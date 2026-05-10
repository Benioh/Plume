import fs from "node:fs/promises";
import path from "node:path";
import type { DiffHunk, PatchDecisionInput, PatchDecisionResult } from "@plume/shared";
import { ProjectManager } from "../project/ProjectManager";
import { assertRelativeProjectPath } from "../security";
import { AgentWorkspaceService } from "../agent/AgentWorkspaceService";
import { SnapshotService } from "./SnapshotService";
import { DiffService } from "./DiffService";
import { HunkApplyService } from "./HunkApplyService";

export class PatchService {
  private snapshots = new SnapshotService();
  private diffs = new DiffService();
  private hunkApply = new HunkApplyService();

  constructor(
    private projects: ProjectManager,
    private workspaces: AgentWorkspaceService
  ) {}

  async accept(sessionId: string, input: PatchDecisionInput): Promise<PatchDecisionResult> {
    const session = this.workspaces.getSession(sessionId);
    const project = this.projects.get(session.projectId);
    const diff = await this.diffs.diff(sessionId, project.rootPath, session.workspacePath, session.sessionPath);
    const blocked = diff.files.filter((file) => file.conflict);
    if (blocked.length) {
      return { ok: false, message: "The file changed after this AI session started. Review cannot be applied safely.", diff };
    }

    let changed = false;
    if (input.scope === "all") {
      for (const file of diff.files) {
        await this.acceptFile(project.rootPath, session.workspacePath, file.path, file.status);
      }
      await this.refreshBaseline(session.sessionPath, project.rootPath);
      changed = diff.files.length > 0;
    } else if (input.scope === "file") {
      if (!input.filePath) {
        throw new Error("filePath is required");
      }
      const file = diff.files.find((item) => item.path === input.filePath);
      if (!file) {
        return { ok: true, message: "No pending changes for this file.", diff };
      }
      await this.acceptFile(project.rootPath, session.workspacePath, file.path, file.status);
      await this.refreshBaseline(session.sessionPath, project.rootPath, [file.path]);
      changed = true;
    } else if (input.scope === "hunk") {
      const acceptedPath = await this.acceptHunk(project.rootPath, session.workspacePath, diff, input);
      if (acceptedPath) {
        await this.refreshBaseline(session.sessionPath, project.rootPath, [acceptedPath]);
        changed = true;
      }
    }

    if (changed) {
      await this.projects.markModified(session.projectId);
    }

    return { ok: true, diff: await this.diffs.diff(sessionId, project.rootPath, session.workspacePath, session.sessionPath) };
  }

  async reject(sessionId: string, input: PatchDecisionInput): Promise<PatchDecisionResult> {
    const session = this.workspaces.getSession(sessionId);
    const project = this.projects.get(session.projectId);
    if (input.scope === "all") {
      await fs.rm(session.workspacePath, { recursive: true, force: true });
      await this.workspaces.restoreWorkspace(session);
    } else if (input.scope === "file") {
      if (!input.filePath) {
        throw new Error("filePath is required");
      }
      const safe = assertRelativeProjectPath(input.filePath);
      await copyIfExists(path.join(project.rootPath, safe), path.join(session.workspacePath, safe));
    } else if (input.scope === "hunk") {
      if (!input.filePath || !input.hunkId) {
        throw new Error("filePath and hunkId are required");
      }
      const diff = await this.diffs.diff(sessionId, project.rootPath, session.workspacePath, session.sessionPath);
      const file = diff.files.find((item) => item.path === input.filePath);
      const hunk = file?.hunks.find((item) => item.id === input.hunkId);
      if (!file || !hunk) {
        return { ok: true, message: "No pending hunk to reject.", diff };
      }
      const safe = assertRelativeProjectPath(input.filePath);
      const shadowPath = path.join(session.workspacePath, safe);
      const currentShadow = await fs.readFile(shadowPath, "utf8");
      const reverse: DiffHunk = {
        ...hunk,
        oldStart: hunk.newStart,
        oldLines: hunk.newLines,
        newStart: hunk.oldStart,
        newLines: hunk.oldLines,
        lines: hunk.lines.map((line) => ({
          ...line,
          type: line.type === "add" ? "delete" : line.type === "delete" ? "add" : "context",
          oldLineNumber: line.newLineNumber,
          newLineNumber: line.oldLineNumber
        }))
      };
      await fs.writeFile(shadowPath, this.hunkApply.apply(currentShadow, safe, reverse));
    }
    return { ok: true, diff: await this.diffs.diff(sessionId, project.rootPath, session.workspacePath, session.sessionPath) };
  }

  private async acceptFile(projectRoot: string, shadowRoot: string, filePath: string, status: string): Promise<void> {
    const safe = assertRelativeProjectPath(filePath);
    const target = path.join(projectRoot, safe);
    const source = path.join(shadowRoot, safe);
    if (status === "deleted") {
      await fs.rm(target, { force: true });
      return;
    }
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.copyFile(source, target);
  }

  private async acceptHunk(projectRoot: string, shadowRoot: string, diff: Awaited<ReturnType<DiffService["diff"]>>, input: PatchDecisionInput): Promise<string | undefined> {
    if (!input.filePath || !input.hunkId) {
      throw new Error("filePath and hunkId are required");
    }
    const safe = assertRelativeProjectPath(input.filePath);
    const file = diff.files.find((item) => item.path === safe);
    const hunk = file?.hunks.find((item) => item.id === input.hunkId);
    if (!file || !hunk) {
      return undefined;
    }
    if (file.status !== "modified") {
      await this.acceptFile(projectRoot, shadowRoot, safe, file.status);
      return safe;
    }
    const targetPath = path.join(projectRoot, safe);
    const original = await fs.readFile(targetPath, "utf8");
    await fs.writeFile(targetPath, this.hunkApply.apply(original, safe, hunk));
    return safe;
  }

  private async refreshBaseline(sessionRoot: string, projectRoot: string, filePaths?: string[]): Promise<void> {
    if (!filePaths) {
      await this.snapshots.writeSnapshot(sessionRoot, await this.snapshots.snapshot(projectRoot));
      return;
    }
    const baseline = await this.snapshots.readSnapshot(sessionRoot).catch(() => ({}) as Awaited<ReturnType<SnapshotService["readSnapshot"]>>);
    for (const filePath of filePaths) {
      const safe = assertRelativeProjectPath(filePath);
      const hash = await this.snapshots.hashFile(projectRoot, safe);
      if (hash) {
        baseline[safe] = hash;
      } else {
        delete baseline[safe];
      }
    }
    await this.snapshots.writeSnapshot(sessionRoot, baseline);
  }
}

async function copyIfExists(from: string, to: string): Promise<void> {
  try {
    await fs.mkdir(path.dirname(to), { recursive: true });
    await fs.copyFile(from, to);
  } catch {
    await fs.rm(to, { force: true });
  }
}
