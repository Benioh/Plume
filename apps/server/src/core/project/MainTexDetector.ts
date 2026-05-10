import fs from "node:fs/promises";
import path from "node:path";
import { assertRelativeProjectPath, isIgnoredProjectPath } from "../security";

const ROOT_FILE_NAMES = ["main.tex", "paper.tex", "manuscript.tex", "thesis.tex"];

async function walkTex(root: string, dir = ""): Promise<string[]> {
  const absolute = path.join(root, dir);
  const entries = await fs.readdir(absolute, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const rel = dir ? `${dir}/${entry.name}` : entry.name;
    if (isIgnoredProjectPath(rel)) {
      continue;
    }
    if (entry.isDirectory()) {
      files.push(...(await walkTex(root, rel)));
    } else if (entry.isFile() && entry.name.endsWith(".tex")) {
      files.push(rel);
    }
  }
  return files.sort();
}

export type RootDetectionResult = {
  rootFile?: string;
  candidates: string[];
  needsUserChoice: boolean;
};

export class MainTexDetector {
  async detect(projectRoot: string, preferredRoot?: string, currentFile?: string): Promise<RootDetectionResult> {
    const candidates: string[] = [];
    if (preferredRoot) {
      const safe = assertRelativeProjectPath(preferredRoot);
      try {
        await fs.access(path.join(projectRoot, safe));
        return { rootFile: safe, candidates: [safe], needsUserChoice: false };
      } catch {
        candidates.push(safe);
      }
    }

    if (currentFile) {
      const rootFromMagic = await this.detectMagicRoot(projectRoot, currentFile);
      if (rootFromMagic) {
        return { rootFile: rootFromMagic, candidates: [rootFromMagic], needsUserChoice: false };
      }
    }

    for (const fileName of ROOT_FILE_NAMES) {
      try {
        await fs.access(path.join(projectRoot, fileName));
        return { rootFile: fileName, candidates: [fileName], needsUserChoice: false };
      } catch {
        // Continue to content scan.
      }
    }

    const texFiles = await walkTex(projectRoot);
    for (const rel of texFiles) {
      const content = await fs.readFile(path.join(projectRoot, rel), "utf8");
      if (/\\documentclass(?:\[[^\]]*])?\{[^}]+}/.test(content)) {
        candidates.push(rel);
      }
    }

    return {
      rootFile: candidates.length === 1 ? candidates[0] : undefined,
      candidates,
      needsUserChoice: candidates.length !== 1
    };
  }

  async detectMagicRoot(projectRoot: string, currentFile: string): Promise<string | undefined> {
    const safe = assertRelativeProjectPath(currentFile);
    const currentAbs = path.join(projectRoot, safe);
    const content = await fs.readFile(currentAbs, "utf8");
    const match = content.match(/^\s*%\s*!TEX\s+root\s*=\s*(.+)$/im);
    if (!match) {
      return undefined;
    }
    const rootRel = assertRelativeProjectPath(path.posix.normalize(path.posix.join(path.posix.dirname(safe), match[1].trim())));
    await fs.access(path.join(projectRoot, rootRel));
    return rootRel;
  }
}
