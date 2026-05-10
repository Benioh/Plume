import fs from "node:fs/promises";
import path from "node:path";
import { ProjectManager } from "../project/ProjectManager";

export type PdfArtifactInfo = {
  exists: boolean;
  path?: string;
  fileName?: string;
  updatedAt?: string;
};

export class PdfArtifactService {
  constructor(private projects: ProjectManager) {}

  async getLatest(projectId: string, rootFile?: string): Promise<PdfArtifactInfo> {
    const project = this.projects.get(projectId);
    const root = rootFile ?? project.rootFile;
    const fileName = `${path.basename(root, path.extname(root))}.pdf`;
    const pdfPath = path.join(project.rootPath, ".plume", "build", fileName);
    try {
      const stat = await fs.stat(pdfPath);
      return { exists: true, path: pdfPath, fileName, updatedAt: stat.mtime.toISOString() };
    } catch {
      return { exists: false, fileName };
    }
  }
}
