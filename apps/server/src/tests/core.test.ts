import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import AdmZip from "adm-zip";
import { describe, expect, it } from "vitest";
import { assertRelativeProjectPath, ensureNoZipSlip, resolveExistingInside } from "../core/security";
import { MainTexDetector } from "../core/project/MainTexDetector";
import { inferCompileProfile } from "../core/compile/CompileProfiles";
import { LatexLogParser } from "../core/compile/LatexLogParser";
import { ProjectScanner } from "../core/project/ProjectScanner";
import { ZipImporter } from "../core/project/ZipImporter";
import { HunkApplyService } from "../core/diff/HunkApplyService";
import { ProjectManager } from "../core/project/ProjectManager";
import { AgentWorkspaceService } from "../core/agent/AgentWorkspaceService";
import { DiffService } from "../core/diff/DiffService";
import { PatchService } from "../core/diff/PatchService";
import { FileService } from "../core/files/FileService";
import { shouldIgnoreForFileTree } from "../core/files/IgnoreRules";
import { FileTreeService } from "../core/project/FileTreeService";

describe("path security", () => {
  it("rejects path escapes", () => {
    expect(() => assertRelativeProjectPath("../secret")).toThrow();
    expect(() => ensureNoZipSlip("../../evil.tex")).toThrow();
  });

  it("rejects symlink escapes", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "plume-sec-"));
    const outside = await fs.mkdtemp(path.join(os.tmpdir(), "plume-out-"));
    await fs.symlink(outside, path.join(root, "link"));
    await expect(resolveExistingInside(root, "link")).rejects.toThrow();
  });
});

describe("root detection and compile profiles", () => {
  it("detects main.tex", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "plume-root-"));
    await fs.writeFile(path.join(root, "main.tex"), "\\documentclass{article}\\begin{document}\\end{document}");
    const result = await new MainTexDetector().detect(root);
    expect(result.rootFile).toBe("main.tex");
  });

  it("chooses xelatex for ctex", () => {
    expect(inferCompileProfile("\\documentclass{ctexart}", "latexmk-pdf")).toBe("latexmk-xelatex");
  });
});

describe("log and paper scanners", () => {
  it("parses file-line-error diagnostics", () => {
    const diagnostics = new LatexLogParser().parse("main.tex:4: Undefined control sequence.");
    expect(diagnostics[0]).toMatchObject({ filePath: "main.tex", line: 4, severity: "error" });
  });

  it("finds missing citations", async () => {
    const root = path.resolve("src/tests/fixtures/bib-paper");
    const outline = await new ProjectScanner().scan(root);
    expect(outline.issues.some((issue) => issue.kind === "missing-citation" && issue.key === "missing2025")).toBe(true);
    expect(outline.issues.some((issue) => issue.kind === "uncited-bib-entry" && issue.key === "unused2023")).toBe(true);
  });
});

describe("zip import and hunk apply", () => {
  it("imports safe zip entries", async () => {
    const zip = new AdmZip();
    zip.addFile("paper/main.tex", Buffer.from("\\documentclass{article}"));
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "plume-zip-"));
    await new ZipImporter().import(zip.toBuffer(), root);
    await expect(fs.readFile(path.join(root, "paper", "main.tex"), "utf8")).resolves.toContain("documentclass");
  });

  it("applies one hunk", () => {
    const result = new HunkApplyService().apply("a\nb\nc\n", "main.tex", {
      id: "h_1",
      oldStart: 2,
      oldLines: 1,
      newStart: 2,
      newLines: 1,
      lines: [{ type: "delete", oldLineNumber: 2, content: "b" }, { type: "add", newLineNumber: 2, content: "B" }]
    });
    expect(result).toBe("a\nB\nc\n");
  });

  it("keeps remaining hunks reviewable after accepting one hunk", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "plume-patch-"));
    const original = Array.from({ length: 24 }, (_, i) => `line ${i + 1}`).join("\n") + "\n";
    const changed = original
      .replace("line 2\n", "line two\n")
      .replace("line 22\n", "line twenty two\n");
    await fs.writeFile(path.join(root, "main.tex"), original);

    const projects = new ProjectManager();
    const project = await projects.openPath(root);
    const workspaces = new AgentWorkspaceService(projects);
    const workspace = await workspaces.create(project.id, []);
    await fs.writeFile(path.join(workspace.workspacePath, "main.tex"), changed);

    const diff = await new DiffService().diff(workspace.sessionId, root, workspace.workspacePath, workspace.sessionPath);
    const file = diff.files.find((item) => item.path === "main.tex");
    expect(file?.hunks).toHaveLength(2);

    const patches = new PatchService(projects, workspaces);
    const result = await patches.accept(workspace.sessionId, {
      scope: "hunk",
      filePath: "main.tex",
      hunkId: file!.hunks[0].id
    });

    expect(result.ok).toBe(true);
    await expect(fs.readFile(path.join(root, "main.tex"), "utf8")).resolves.toContain("line two");
    await expect(fs.readFile(path.join(root, "main.tex"), "utf8")).resolves.toContain("line 22");
    const remaining = result.diff?.files.find((item) => item.path === "main.tex");
    expect(remaining?.conflict).not.toBe(true);
    expect(remaining?.hunks).toHaveLength(1);
    await projects.forget(project.id);
    await fs.rm(root, { recursive: true, force: true });
  });

  it("uploads and serves image assets without treating them as editor text", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "plume-asset-"));
    await fs.writeFile(path.join(root, "main.tex"), "\\documentclass{article}\\begin{document}\\end{document}");
    const projects = new ProjectManager();
    const project = await projects.openPath(root);
    const files = new FileService(projects);

    const uploaded = await files.uploadAsset(project.id, "figures/demo.png", Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    expect(uploaded.path).toBe("figures/demo.png");
    await expect(files.read(project.id, "figures/demo.png")).rejects.toThrow(/editable/);

    const asset = await files.readAsset(project.id, "figures/demo.png");
    expect(asset.mimeType).toBe("image/png");
    await expect(fs.readFile(asset.absolutePath)).resolves.toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    await projects.forget(project.id);
    await fs.rm(root, { recursive: true, force: true });
  });

  it("hides LaTeX build artifacts from the editor file tree", async () => {
    expect(shouldIgnoreForFileTree("main.aux")).toBe(true);
    expect(shouldIgnoreForFileTree("main.synctex.gz")).toBe(true);
    expect(shouldIgnoreForFileTree("figures/plot.png")).toBe(false);

    const root = await fs.mkdtemp(path.join(os.tmpdir(), "plume-tree-"));
    await fs.writeFile(path.join(root, "main.tex"), "\\documentclass{article}");
    await fs.writeFile(path.join(root, "main.log"), "compile log");
    await fs.writeFile(path.join(root, "main.synctex.gz"), "sync");

    const tree = await new FileTreeService().scan(root);
    expect(tree.map((node) => node.name)).toEqual(["main.tex"]);
    await fs.rm(root, { recursive: true, force: true });
  });
});
