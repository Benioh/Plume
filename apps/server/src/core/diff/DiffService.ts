import fs from "node:fs/promises";
import path from "node:path";
import { structuredPatch } from "diff";
import type { DiffHunk, DiffLine, DiffSummary, FileDiff } from "@plume/shared";
import { SnapshotService, type Snapshot } from "./SnapshotService";

export class DiffService {
  private snapshots = new SnapshotService();

  async diff(sessionId: string, originalRoot: string, shadowRoot: string, sessionRoot?: string): Promise<DiffSummary> {
    const [originalFiles, shadowFiles] = await Promise.all([this.snapshots.walk(originalRoot), this.snapshots.walk(shadowRoot)]);
    const allFiles = [...new Set([...originalFiles, ...shadowFiles])].sort();
    const baseline: Snapshot = sessionRoot ? await this.snapshots.readSnapshot(sessionRoot).catch(() => ({})) : {};
    const files: FileDiff[] = [];

    for (const rel of allFiles) {
      const [oldText, newText] = await Promise.all([readText(path.join(originalRoot, rel)), readText(path.join(shadowRoot, rel))]);
      if (oldText === newText) {
        continue;
      }
      const status: FileDiff["status"] = oldText === undefined ? "added" : newText === undefined ? "deleted" : "modified";
      const patch = structuredPatch(rel, rel, oldText ?? "", newText ?? "", "project", "agent", { context: 3 });
      const currentHash = await this.snapshots.hashFile(originalRoot, rel);
      files.push({
        path: rel,
        status,
        baselineHash: baseline[rel],
        currentHash,
        conflict: baseline[rel] !== undefined && currentHash !== baseline[rel],
        hunks: patch.hunks.map((hunk, hunkIndex) => toDiffHunk(rel, hunkIndex, hunk))
      });
    }

    return { sessionId, files };
  }
}

async function readText(filePath: string): Promise<string | undefined> {
  try {
    const buffer = await fs.readFile(filePath);
    if (buffer.includes(0)) {
      return undefined;
    }
    return buffer.toString("utf8");
  } catch {
    return undefined;
  }
}

type StructuredHunk = ReturnType<typeof structuredPatch>["hunks"][number];

function toDiffHunk(filePath: string, index: number, hunk: StructuredHunk): DiffHunk {
  let oldLine = hunk.oldStart;
  let newLine = hunk.newStart;
  const lines: DiffLine[] = hunk.lines.map((line) => {
    const sign = line[0];
    const content = line.slice(1);
    if (sign === "+") {
      const value: DiffLine = { type: "add", newLineNumber: newLine, content };
      newLine += 1;
      return value;
    }
    if (sign === "-") {
      const value: DiffLine = { type: "delete", oldLineNumber: oldLine, content };
      oldLine += 1;
      return value;
    }
    const value: DiffLine = { type: "context", oldLineNumber: oldLine, newLineNumber: newLine, content };
    oldLine += 1;
    newLine += 1;
    return value;
  });
  return {
    id: `h_${Buffer.from(`${filePath}:${index}:${hunk.oldStart}:${hunk.newStart}`).toString("base64url")}`,
    oldStart: hunk.oldStart,
    oldLines: hunk.oldLines,
    newStart: hunk.newStart,
    newLines: hunk.newLines,
    lines
  };
}
