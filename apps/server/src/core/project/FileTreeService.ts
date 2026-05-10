import fs from "node:fs/promises";
import path from "node:path";
import type { FileTreeNode } from "@plume/shared";
import { SUPPORTED_ASSET_EXTENSIONS, SUPPORTED_TEXT_EXTENSIONS } from "@plume/shared";
import { shouldIgnoreForFileTree } from "../files/IgnoreRules";

function isSupported(fileName: string): boolean {
  const ext = path.extname(fileName).toLowerCase();
  return (SUPPORTED_TEXT_EXTENSIONS as readonly string[]).includes(ext) || (SUPPORTED_ASSET_EXTENSIONS as readonly string[]).includes(ext);
}

export class FileTreeService {
  async scan(projectRoot: string): Promise<FileTreeNode[]> {
    return this.scanDir(projectRoot, "");
  }

  private async scanDir(projectRoot: string, dir: string): Promise<FileTreeNode[]> {
    const entries = await fs.readdir(path.join(projectRoot, dir), { withFileTypes: true });
    const nodes: FileTreeNode[] = [];
    for (const entry of entries) {
      const rel = dir ? `${dir}/${entry.name}` : entry.name;
      if (shouldIgnoreForFileTree(rel)) {
        continue;
      }
      if (entry.isDirectory()) {
        nodes.push({
          name: entry.name,
          path: rel,
          kind: "directory",
          supported: true,
          children: await this.scanDir(projectRoot, rel)
        });
      } else if (entry.isFile()) {
        nodes.push({
          name: entry.name,
          path: rel,
          kind: "file",
          supported: isSupported(entry.name)
        });
      }
    }
    return nodes.sort((a, b) => {
      if (a.kind !== b.kind) {
        return a.kind === "directory" ? -1 : 1;
      }
      return a.name.localeCompare(b.name);
    });
  }
}
