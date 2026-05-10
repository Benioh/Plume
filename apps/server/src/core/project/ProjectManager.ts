import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import type { CreateProjectInput, ProjectMetadata, ProjectSummary, UpdateProjectSettingsInput } from "@plume/shared";
import { displayPathOnly, repoRoot } from "../paths";
import { isSubpath } from "../security";
import { FileTreeService } from "./FileTreeService";
import { MainTexDetector } from "./MainTexDetector";
import { ProjectRegistry } from "./ProjectRegistry";
import { ZipImporter } from "./ZipImporter";

export type ProjectRecord = ProjectSummary & {
  rootPath: string;
  metadata: ProjectMetadata;
};

const DEFAULT_TEX = String.raw`\documentclass{article}
% Compile with XeLaTeX. The ctex package enables CJK (Chinese) typesetting
% while remaining fully compatible with English documents.
\usepackage[UTF8]{ctex}
\usepackage{hyperref}

\title{Plume Sample Paper}
\author{Your Name}
\date{\today}

\begin{document}
\maketitle

\begin{abstract}
This is a local-first LaTeX project created by Plume.
本项目支持中英文混排。
\end{abstract}

\section{Introduction}
Plume keeps editing, compilation, and AI review on your machine.

\end{document}
`;

export class ProjectManager {
  private projects = new Map<string, ProjectRecord>();
  private detector = new MainTexDetector();
  private treeService = new FileTreeService();
  private zipImporter = new ZipImporter();
  private registry = new ProjectRegistry();

  async init(): Promise<void> {
    const entries = await this.registry.load();
    for (const entry of entries) {
      try {
        const stat = await fs.stat(entry.rootPath);
        if (!stat.isDirectory()) continue;
        const metadata = await this.loadOrCreateMetadata(entry.rootPath);
        this.register(entry.rootPath, metadata, { touch: false, lastOpenedAt: entry.lastOpenedAt });
      } catch {
        // Path no longer exists or is unreadable; drop silently.
        await this.registry.remove(entry.rootPath);
      }
    }
  }

  list(): ProjectSummary[] {
    return [...this.projects.values()]
      .map((project) => this.toSummary(project))
      .sort((a, b) => Date.parse(b.lastOpenedAt ?? b.updatedAt) - Date.parse(a.lastOpenedAt ?? a.updatedAt));
  }

  async forget(projectId: string): Promise<void> {
    const project = this.projects.get(projectId);
    if (!project) return;
    this.projects.delete(projectId);
    await this.registry.remove(project.rootPath);
  }

  async createProject(input: CreateProjectInput): Promise<ProjectSummary> {
    const parent = await this.resolveParentPath(input.parentPath);
    const displayName = this.requireDisplayName(input.name);
    const folderName = this.sanitizeName(displayName);
    const rootPath = path.join(parent, folderName);
    if (!isSubpath(parent, rootPath)) {
      throw new Error("Project path escapes parent directory");
    }
    await fs.mkdir(rootPath, { recursive: false });
    await fs.writeFile(path.join(rootPath, "main.tex"), DEFAULT_TEX);
    await fs.writeFile(path.join(rootPath, "refs.bib"), "% Add BibTeX entries here.\n");
    const metadata = this.defaultMetadata(displayName, "main.tex");
    await this.writeMetadata(rootPath, metadata);
    return this.register(rootPath, metadata);
  }

  async openPath(projectPath: string, name?: string): Promise<ProjectSummary> {
    const targetPath = await fs.realpath(projectPath);
    const stat = await fs.stat(targetPath);
    let rootPath = targetPath;
    let preferredRootFile: string | undefined;
    const preferredName = this.optionalDisplayName(name);

    if (stat.isFile()) {
      rootPath = path.dirname(targetPath);
      preferredRootFile = path.basename(targetPath);
    } else if (!stat.isDirectory()) {
      throw new Error("Project path must be a directory or file");
    }

    const metadata = await this.loadOrCreateMetadata(rootPath, preferredRootFile, preferredName);
    return this.register(rootPath, metadata);
  }

  async importZip(buffer: Buffer, targetParentPath?: string, fileName = "plume-import.zip", name?: string): Promise<ProjectSummary> {
    const parent = await this.resolveParentPath(targetParentPath);
    const displayName = this.optionalDisplayName(name);
    const defaultImportName = path.basename(fileName, path.extname(fileName)) || "plume-import";
    const base = this.sanitizeName(displayName ?? defaultImportName);
    const rootPath = await this.nextAvailablePath(parent, base);
    await this.zipImporter.import(buffer, rootPath);
    const metadata = await this.loadOrCreateMetadata(rootPath, undefined, displayName);
    return this.register(rootPath, metadata);
  }

  get(projectId: string): ProjectRecord {
    const project = this.projects.get(projectId);
    if (!project) {
      throw new Error("Unknown project. Open the project path again.");
    }
    return project;
  }

  async getTree(projectId: string) {
    return this.treeService.scan(this.get(projectId).rootPath);
  }

  async updateSettings(projectId: string, input: UpdateProjectSettingsInput): Promise<ProjectSummary> {
    const project = this.get(projectId);
    const metadata: ProjectMetadata = {
      ...project.metadata,
      ...input,
      updatedAt: new Date().toISOString()
    };
    await this.writeMetadata(project.rootPath, metadata);
    this.applyMetadata(project, metadata);
    return this.toSummary(project);
  }

  async markOpened(projectId: string): Promise<ProjectSummary> {
    const project = this.get(projectId);
    const lastOpenedAt = new Date().toISOString();
    project.lastOpenedAt = lastOpenedAt;
    await this.registry.touch(project.rootPath, lastOpenedAt);
    return this.toSummary(project);
  }

  async markModified(projectId: string): Promise<ProjectSummary> {
    const project = this.get(projectId);
    const metadata: ProjectMetadata = {
      ...project.metadata,
      updatedAt: new Date().toISOString()
    };
    await this.writeMetadata(project.rootPath, metadata);
    this.applyMetadata(project, metadata);
    return this.toSummary(project);
  }

  private async loadOrCreateMetadata(rootPath: string, preferredRootFile?: string, preferredName?: string): Promise<ProjectMetadata> {
    const metadataPath = path.join(rootPath, ".plume", "project.json");
    try {
      const metadata = JSON.parse(await fs.readFile(metadataPath, "utf8")) as ProjectMetadata;
      const updates: Partial<ProjectMetadata> = {};
      if (preferredRootFile && metadata.rootFile !== preferredRootFile) {
        updates.rootFile = preferredRootFile;
      }
      if (preferredName && metadata.name !== preferredName) {
        updates.name = preferredName;
      }
      if (Object.keys(updates).length > 0) {
        const updated = { ...metadata, ...updates, updatedAt: new Date().toISOString() };
        await this.writeMetadata(rootPath, updated);
        return updated;
      }
      return metadata;
    } catch {
      const detection = await this.detector.detect(rootPath, preferredRootFile);
      const rootFile = detection.rootFile ?? preferredRootFile ?? detection.candidates[0] ?? "main.tex";
      const metadata = this.defaultMetadata(preferredName ?? path.basename(rootPath), rootFile);
      await this.writeMetadata(rootPath, metadata);
      return metadata;
    }
  }

  private async writeMetadata(rootPath: string, metadata: ProjectMetadata): Promise<void> {
    await fs.mkdir(path.join(rootPath, ".plume"), { recursive: true });
    await fs.writeFile(path.join(rootPath, ".plume", "project.json"), `${JSON.stringify(metadata, null, 2)}\n`);
  }

  private register(rootPath: string, metadata: ProjectMetadata, options: { touch?: boolean; lastOpenedAt?: string } = {}): ProjectSummary {
    const touch = options.touch !== false;
    const lastOpenedAt = touch ? new Date().toISOString() : options.lastOpenedAt;
    const existing = [...this.projects.values()].find((project) => project.rootPath === rootPath);
    if (existing) {
      this.applyMetadata(existing, metadata);
      if (lastOpenedAt) existing.lastOpenedAt = lastOpenedAt;
      if (touch && lastOpenedAt) void this.registry.touch(rootPath, lastOpenedAt);
      return this.toSummary(existing);
    }
    const record: ProjectRecord = {
      id: projectIdForRoot(rootPath),
      name: metadata.name,
      displayPath: displayPathOnly(rootPath),
      rootPath,
      rootFile: metadata.rootFile,
      compileProfile: metadata.compileProfile,
      autoCompile: metadata.autoCompile,
      createdAt: metadata.createdAt,
      updatedAt: metadata.updatedAt,
      lastOpenedAt,
      metadata
    };
    this.projects.set(record.id, record);
    if (touch && lastOpenedAt) void this.registry.touch(rootPath, lastOpenedAt);
    return this.toSummary(record);
  }

  private toSummary(project: ProjectRecord): ProjectSummary {
    return {
      id: project.id,
      name: project.name,
      displayPath: project.displayPath,
      rootFile: project.rootFile,
      compileProfile: project.compileProfile,
      autoCompile: project.autoCompile,
      createdAt: project.metadata.createdAt,
      updatedAt: project.metadata.updatedAt,
      lastOpenedAt: project.lastOpenedAt
    };
  }

  private applyMetadata(project: ProjectRecord, metadata: ProjectMetadata): void {
    project.metadata = metadata;
    project.name = metadata.name;
    project.rootFile = metadata.rootFile;
    project.compileProfile = metadata.compileProfile;
    project.autoCompile = metadata.autoCompile;
    project.createdAt = metadata.createdAt;
    project.updatedAt = metadata.updatedAt;
  }

  private defaultMetadata(name: string, rootFile: string): ProjectMetadata {
    const now = new Date().toISOString();
    return {
      version: 1,
      name,
      rootFile,
      compileProfile: "latexmk-xelatex",
      autoCompile: true,
      createdAt: now,
      updatedAt: now
    };
  }

  private sanitizeName(name: string): string {
    const sanitized = name.trim().replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");
    if (!sanitized) {
      throw new Error("Project name is required");
    }
    return sanitized;
  }

  private requireDisplayName(name: string): string {
    const trimmed = name.trim();
    if (!trimmed) {
      throw new Error("Project name is required");
    }
    return trimmed;
  }

  private optionalDisplayName(name?: string): string | undefined {
    const trimmed = name?.trim();
    return trimmed || undefined;
  }

  private async nextAvailablePath(parent: string, baseName: string): Promise<string> {
    for (let index = 0; index < 1000; index += 1) {
      const candidate = path.join(parent, index === 0 ? baseName : `${baseName}-${index}`);
      try {
        await fs.access(candidate);
      } catch {
        return candidate;
      }
    }
    throw new Error("Could not find an available import directory");
  }

  private async resolveParentPath(parentPath?: string): Promise<string> {
    const configured = parentPath?.trim();
    if (configured) {
      const parent = await fs.realpath(configured);
      const stat = await fs.stat(parent);
      if (!stat.isDirectory()) {
        throw new Error("Parent path must be a directory");
      }
      return parent;
    }

    const fallback = process.env.PLUME_PROJECTS_DIR || path.join(repoRoot, "plume-projects");
    await fs.mkdir(fallback, { recursive: true });
    return fs.realpath(fallback);
  }
}

function projectIdForRoot(rootPath: string): string {
  return `p_${createHash("sha256").update(rootPath).digest("hex").slice(0, 24)}`;
}
