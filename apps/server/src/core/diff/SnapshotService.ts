import fs from "node:fs/promises";
import type { Dirent } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { shouldIgnoreForAgent } from "../files/IgnoreRules";

export type Snapshot = Record<string, string>;

export function hashContent(content: Buffer | string): string {
  return crypto.createHash("sha256").update(content).digest("hex");
}

export class SnapshotService {
  async snapshot(root: string): Promise<Snapshot> {
    const files = await this.walk(root);
    const snapshot: Snapshot = {};
    for (const rel of files) {
      snapshot[rel] = hashContent(await fs.readFile(path.join(root, rel)));
    }
    return snapshot;
  }

  async writeSnapshot(root: string, snapshot: Snapshot): Promise<void> {
    await fs.writeFile(path.join(root, "baseline.json"), `${JSON.stringify(snapshot, null, 2)}\n`);
  }

  async readSnapshot(sessionRoot: string): Promise<Snapshot> {
    return JSON.parse(await fs.readFile(path.join(sessionRoot, "baseline.json"), "utf8")) as Snapshot;
  }

  async hashFile(root: string, relativePath: string): Promise<string | undefined> {
    try {
      return hashContent(await fs.readFile(path.join(root, relativePath)));
    } catch {
      return undefined;
    }
  }

  async walk(root: string, dir = ""): Promise<string[]> {
    const absolute = path.join(root, dir);
    let entries: Dirent[];
    try {
      entries = await fs.readdir(absolute, { withFileTypes: true });
    } catch {
      return [];
    }
    const files: string[] = [];
    for (const entry of entries) {
      const rel = dir ? `${dir}/${entry.name}` : entry.name;
      if (shouldIgnoreForAgent(rel)) {
        continue;
      }
      if (entry.isDirectory()) {
        files.push(...(await this.walk(root, rel)));
      } else if (entry.isFile()) {
        files.push(rel);
      }
    }
    return files.sort();
  }
}
