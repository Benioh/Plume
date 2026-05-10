import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { LatexDiagnostic } from "@plume/shared";
import { api } from "../api/client";
import { useProjectStore } from "./projectStore";

type ViewState = { line: number; column: number };

type EditorState = {
  openTabs: string[];
  currentFile?: string;
  content: string;
  savedContent: string;
  dirty: boolean;
  cursorLine: number;
  cursorColumn: number;
  diagnostics: LatexDiagnostic[];
  viewState: Record<string, ViewState>;
  pendingScroll?: { filePath: string; line: number; column?: number };

  openFile(path: string): Promise<void>;
  closeTab(path: string): Promise<void>;
  closeOtherTabs(keep: string): void;
  closeAllTabs(): void;
  setContent(content: string): void;
  save(): Promise<void>;
  setCursor(line: number, column: number): void;
  setDiagnostics(diagnostics: LatexDiagnostic[]): void;
  requestScroll(filePath: string, line: number, column?: number): void;
  clearPendingScroll(): void;
  reset(): void;
};

export const useEditorStore = create<EditorState>()(
  persist(
    (set, get) => ({
      openTabs: [],
      content: "",
      savedContent: "",
      dirty: false,
      cursorLine: 1,
      cursorColumn: 1,
      diagnostics: [],
      viewState: {},

      async openFile(path) {
        const project = useProjectStore.getState().project;
        if (!project) return;
        const current = get().currentFile;
        if (current && current !== path && get().dirty) {
          try { await get().save(); } catch { /* noop */ }
        }
        const file = await api.readFile(project.id, path);
        const tabs = get().openTabs.includes(file.path) ? get().openTabs : [...get().openTabs, file.path];
        const vs = get().viewState[file.path];
        set({
          openTabs: tabs,
          currentFile: file.path,
          content: file.content,
          savedContent: file.content,
          dirty: false,
          cursorLine: vs?.line ?? 1,
          cursorColumn: vs?.column ?? 1
        });
      },

      async closeTab(path) {
        const tabs = get().openTabs.filter((t) => t !== path);
        const wasActive = get().currentFile === path;
        set({ openTabs: tabs });
        if (wasActive) {
          if (tabs.length) {
            const next = tabs[tabs.length - 1];
            await get().openFile(next).catch(() => undefined);
          } else {
            set({ currentFile: undefined, content: "", savedContent: "", dirty: false });
          }
        }
      },

      closeOtherTabs(keep) {
        const tabs = get().openTabs.includes(keep) ? [keep] : get().openTabs.slice(0, 1);
        set({ openTabs: tabs });
      },

      closeAllTabs() {
        set({ openTabs: [], currentFile: undefined, content: "", savedContent: "", dirty: false });
      },

      setContent(content) {
        set({ content, dirty: content !== get().savedContent });
      },

      async save() {
        const project = useProjectStore.getState().project;
        const { currentFile, content } = get();
        if (!project || !currentFile) return;
        const saved = await api.saveFile(project.id, { path: currentFile, content });
        set({ content: saved.content, savedContent: saved.content, dirty: false });
        await useProjectStore.getState().refreshOutline().catch(() => undefined);
      },

      setCursor(line, column) {
        const file = get().currentFile;
        const next: Partial<EditorState> = { cursorLine: line, cursorColumn: column };
        if (file) next.viewState = { ...get().viewState, [file]: { line, column } };
        set(next as EditorState);
      },

      setDiagnostics(diagnostics) {
        set({ diagnostics });
      },

      requestScroll(filePath, line, column) {
        set({ pendingScroll: { filePath, line, column } });
      },

      clearPendingScroll() {
        set({ pendingScroll: undefined });
      },

      reset() {
        set({ openTabs: [], currentFile: undefined, content: "", savedContent: "", dirty: false, viewState: {} });
      }
    }),
    {
      name: "plume.editor.v1",
      partialize: (s) => ({ viewState: s.viewState })
    }
  )
);
