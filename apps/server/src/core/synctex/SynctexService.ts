import path from "node:path";
import { execa } from "execa";
import type { ForwardSynctexInput, ForwardSynctexResult, InverseSynctexInput, InverseSynctexResult } from "@plume/shared";
import { ProjectManager } from "../project/ProjectManager";
import { PdfArtifactService } from "../pdf/PdfArtifactService";
import { assertRelativeProjectPath } from "../security";

export class SynctexService {
  constructor(
    private projects: ProjectManager,
    private pdfs: PdfArtifactService
  ) {}

  async forward(projectId: string, input: ForwardSynctexInput): Promise<ForwardSynctexResult> {
    const project = this.projects.get(projectId);
    const pdf = await this.pdfs.getLatest(projectId);
    if (!pdf.exists || !pdf.path) {
      return { ok: false, message: "No compiled PDF is available for SyncTeX." };
    }
    const sourceFile = assertRelativeProjectPath(input.sourceFile);
    const absoluteSource = path.join(project.rootPath, sourceFile);
    const result = await execa("synctex", ["view", "-i", `${input.line}:${input.column}:${absoluteSource}`, "-o", pdf.path], { cwd: project.rootPath, reject: false });
    if (result.exitCode !== 0) {
      return { ok: false, message: result.stderr || "SyncTeX forward search failed." };
    }
    return parseView(result.stdout);
  }

  async inverse(projectId: string, input: InverseSynctexInput): Promise<InverseSynctexResult> {
    const project = this.projects.get(projectId);
    const pdf = await this.pdfs.getLatest(projectId);
    if (!pdf.exists || !pdf.path) {
      return { ok: false, message: "No compiled PDF is available for SyncTeX." };
    }
    const result = await execa("synctex", ["edit", "-o", `${input.page}:${input.x}:${input.y}:${pdf.path}`], { cwd: project.rootPath, reject: false });
    if (result.exitCode !== 0) {
      return { ok: false, message: result.stderr || "SyncTeX inverse search failed." };
    }
    return parseEdit(project.rootPath, result.stdout);
  }
}

function readNumber(output: string, key: string, fallback = 0): number {
  const match = output.match(new RegExp(`^${key}:\\s*(-?\\d+(?:\\.\\d+)?)`, "im"));
  return match ? Number(match[1]) : fallback;
}

function parseView(output: string): ForwardSynctexResult {
  const page = readNumber(output, "Page", 1);
  const x = readNumber(output, "x");
  const y = readNumber(output, "y");
  const width = readNumber(output, "W", readNumber(output, "Width", 16));
  const height = readNumber(output, "H", readNumber(output, "Height", 12));
  return { ok: true, page, x, y, width, height };
}

function parseEdit(projectRoot: string, output: string): InverseSynctexResult {
  const input = output.match(/^Input:\s*(.+)$/im)?.[1]?.trim();
  const line = readNumber(output, "Line", 1);
  const column = Math.max(1, readNumber(output, "Column", 1));
  if (!input) {
    return { ok: false, message: "SyncTeX did not return a source file." };
  }
  const sourcePath = path.isAbsolute(input) ? input : path.resolve(projectRoot, input);
  const relative = path.relative(projectRoot, sourcePath).replace(/\\/g, "/");
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    return { ok: false, message: "SyncTeX returned a source file outside the project." };
  }
  return { ok: true, sourceFile: relative, line, column };
}
