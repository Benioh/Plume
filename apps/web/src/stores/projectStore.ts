import { create } from "zustand";
import type { FileTreeNode, PaperOutline, ProjectSummary } from "@plume/shared";
import { api } from "../api/client";

type ProjectState = {
  project?: ProjectSummary;
  tree: FileTreeNode[];
  outline?: PaperOutline;
  error?: string;
  setProject(project: ProjectSummary): Promise<void>;
  refreshTree(): Promise<void>;
  refreshOutline(): Promise<void>;
};

const LAST_PROJECT_KEY = "plume.lastProjectId";

export function getLastProjectId(): string | null {
  try {
    return localStorage.getItem(LAST_PROJECT_KEY);
  } catch {
    return null;
  }
}

export const useProjectStore = create<ProjectState>((set, get) => ({
  tree: [],
  async setProject(project) {
    const activeProject = await api.project(project.id).catch(() => project);
    set({ project: activeProject, error: undefined });
    try {
      localStorage.setItem(LAST_PROJECT_KEY, activeProject.id);
    } catch {
      /* ignore quota errors */
    }
    await get().refreshTree();
    await get().refreshOutline().catch(() => undefined);
  },
  async refreshTree() {
    const { project } = get();
    if (!project) {
      return;
    }
    set({ tree: await api.tree(project.id) });
  },
  async refreshOutline() {
    const { project } = get();
    if (!project) {
      return;
    }
    set({ outline: await api.outline(project.id) });
  }
}));
