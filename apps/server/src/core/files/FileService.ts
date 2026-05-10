import fs from "node:fs/promises";
import path from "node:path";
import type { CreateFileInput, ReadFileResponse, RenameFileInput, SaveFileInput, SearchResult, UploadAssetResponse } from "@plume/shared";
import { ProjectManager } from "../project/ProjectManager";
import { assertRelativeProjectPath, isSensitiveFile, resolveExistingInside, resolveWritableInside } from "../security";
import { isSupportedAssetFile, isSupportedTextFile } from "./IgnoreRules";
import { SnapshotService } from "../diff/SnapshotService";

const MAX_TEXT_FILE_SIZE = 3 * 1024 * 1024;
const MAX_ASSET_FILE_SIZE = 50 * 1024 * 1024;

export type AssetFile = {
  absolutePath: string;
  mimeType: string;
  size: number;
};

export class FileService {
  private snapshots = new SnapshotService();

  constructor(private projects: ProjectManager) {}

  async read(projectId: string, relativePath: string): Promise<ReadFileResponse> {
    const project = this.projects.get(projectId);
    const safe = assertRelativeProjectPath(relativePath);
    if (!isSupportedTextFile(safe)) {
      throw new Error("Only .tex, .bib, .sty, .cls, .md, and .txt files are editable");
    }
    const absolute = await resolveExistingInside(project.rootPath, safe);
    const stat = await fs.stat(absolute);
    if (!stat.isFile()) {
      throw new Error("Path is not a file");
    }
    if (stat.size > MAX_TEXT_FILE_SIZE) {
      throw new Error("File is too large for editor mode");
    }
    return { path: safe, content: await fs.readFile(absolute, "utf8"), mtimeMs: stat.mtimeMs };
  }

  async readAsset(projectId: string, relativePath: string): Promise<AssetFile> {
    const project = this.projects.get(projectId);
    const safe = assertRelativeProjectPath(relativePath);
    if (!isSupportedAssetFile(safe)) {
      throw new Error("Only image and PDF assets can be previewed");
    }
    if (isSensitiveFile(safe)) {
      throw new Error("Sensitive files cannot be served");
    }
    const absolute = await resolveExistingInside(project.rootPath, safe);
    const stat = await fs.stat(absolute);
    if (!stat.isFile()) {
      throw new Error("Path is not a file");
    }
    return { absolutePath: absolute, mimeType: mimeTypeForAsset(safe), size: stat.size };
  }

  async uploadAsset(projectId: string, relativePath: string, content: Buffer): Promise<UploadAssetResponse> {
    const project = this.projects.get(projectId);
    const safe = assertRelativeProjectPath(relativePath);
    if (!safe) {
      throw new Error("Upload path is required");
    }
    if (!isSupportedAssetFile(safe)) {
      throw new Error("Only .png, .jpg, .jpeg, .svg, .pdf, and .eps assets can be uploaded");
    }
    if (isSensitiveFile(safe)) {
      throw new Error("Sensitive files cannot be uploaded");
    }
    if (content.length > MAX_ASSET_FILE_SIZE) {
      throw new Error("Asset is too large");
    }
    const absolute = await resolveWritableInside(project.rootPath, safe);
    const overwritten = await exists(absolute);
    await fs.mkdir(path.dirname(absolute), { recursive: true });
    await fs.writeFile(absolute, content);
    const stat = await fs.stat(absolute);
    await this.projects.markModified(projectId);
    return { path: safe, size: stat.size, mtimeMs: stat.mtimeMs, overwritten };
  }

  async save(projectId: string, input: SaveFileInput): Promise<ReadFileResponse> {
    const project = this.projects.get(projectId);
    const safe = assertRelativeProjectPath(input.path);
    if (!isSupportedTextFile(safe)) {
      throw new Error("Only supported text files can be saved");
    }
    const absolute = await resolveWritableInside(project.rootPath, safe);
    await fs.mkdir(path.dirname(absolute), { recursive: true });
    await fs.writeFile(absolute, input.content);
    const stat = await fs.stat(absolute);
    await this.projects.markModified(projectId);
    return { path: safe, content: input.content, mtimeMs: stat.mtimeMs };
  }

  async create(projectId: string, input: CreateFileInput): Promise<void> {
    const project = this.projects.get(projectId);
    const safe = assertRelativeProjectPath(input.path);
    const absolute = await resolveWritableInside(project.rootPath, safe);
    if (input.kind === "directory") {
      await fs.mkdir(absolute, { recursive: true });
      await this.projects.markModified(projectId);
      return;
    }
    if (!isSupportedTextFile(safe)) {
      throw new Error("Only supported text files can be created from the editor");
    }
    await fs.mkdir(path.dirname(absolute), { recursive: true });
    await fs.writeFile(absolute, input.content ?? "");
    await this.projects.markModified(projectId);
  }

  async rename(projectId: string, input: RenameFileInput): Promise<void> {
    const project = this.projects.get(projectId);
    const oldSafe = assertRelativeProjectPath(input.oldPath);
    const newSafe = assertRelativeProjectPath(input.newPath);
    const oldAbs = await resolveExistingInside(project.rootPath, oldSafe);
    const newAbs = await resolveWritableInside(project.rootPath, newSafe);
    await fs.mkdir(path.dirname(newAbs), { recursive: true });
    await fs.rename(oldAbs, newAbs);
    await this.projects.markModified(projectId);
  }

  async delete(projectId: string, relativePath: string): Promise<void> {
    const project = this.projects.get(projectId);
    const safe = assertRelativeProjectPath(relativePath);
    const absolute = await resolveExistingInside(project.rootPath, safe);
    await fs.rm(absolute, { recursive: true, force: true });
    await this.projects.markModified(projectId);
  }

  async search(projectId: string, query: string): Promise<SearchResult[]> {
    const trimmed = query.trim();
    if (!trimmed) {
      return [];
    }
    const project = this.projects.get(projectId);
    const results: SearchResult[] = [];
    const files = (await this.snapshots.walk(project.rootPath)).filter(isSupportedTextFile);
    for (const rel of files) {
      const content = await fs.readFile(path.join(project.rootPath, rel), "utf8").catch(() => "");
      content.split(/\r?\n/).forEach((line, index) => {
        if (line.toLowerCase().includes(trimmed.toLowerCase())) {
          results.push({ path: rel, line: index + 1, preview: line.trim().slice(0, 180) });
        }
      });
      if (results.length >= 200) {
        break;
      }
    }
    return results;
  }
}

function mimeTypeForAsset(relativePath: string): string {
  switch (path.extname(relativePath).toLowerCase()) {
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".svg":
      return "image/svg+xml";
    case ".pdf":
      return "application/pdf";
    case ".eps":
      return "application/postscript";
    default:
      return "application/octet-stream";
  }
}

async function exists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}
