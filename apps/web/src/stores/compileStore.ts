import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CompileJob, ServerEvent } from "@plume/shared";
import { api } from "../api/client";
import { useEditorStore } from "./editorStore";
import { useProjectStore } from "./projectStore";

const MAX_LOG_CHUNKS = 4000;

type CompileState = {
  latest?: CompileJob | null;
  log: string[];
  compiling: boolean;
  autoCompile: boolean;
  handleEvent(event: ServerEvent): void;
  compile(reason?: "manual" | "autosave" | "agent"): Promise<void>;
  cancel(): Promise<void>;
  toggleAutoCompile(): void;
  setAutoCompile(value: boolean): void;
  clearLog(): void;
};

export const useCompileStore = create<CompileState>()(
  persist(
    (set, get) => ({
      latest: null,
      log: [],
      compiling: false,
      autoCompile: false,
      handleEvent(event) {
        if (event.type === "compile:job") {
          const log = event.job.log ? [event.job.log] : get().log;
          set({
            latest: event.job,
            compiling: event.job.status === "compiling" || event.job.status === "queued",
            log
          });
          useEditorStore.getState().setDiagnostics(event.job.diagnostics);
        }
        if (event.type === "compile:stdout" || event.type === "compile:stderr") {
          const log = [...get().log, event.text];
          if (log.length > MAX_LOG_CHUNKS) log.splice(0, log.length - MAX_LOG_CHUNKS);
          set({ log });
        }
        if (event.type === "compile:diagnostics") {
          useEditorStore.getState().setDiagnostics(event.diagnostics);
        }
      },
      async compile(reason = "manual") {
        const project = useProjectStore.getState().project;
        if (!project) return;
        if (useEditorStore.getState().dirty) {
          await useEditorStore.getState().save();
        }
        set({ compiling: true, log: [] });
        try {
          const job = await api.compile(project.id, {
            rootFile: project.rootFile,
            profile: project.compileProfile,
            reason
          });
          set({ latest: job, compiling: false, log: job.log ? [job.log] : [] });
          useEditorStore.getState().setDiagnostics(job.diagnostics);
        } catch (e) {
          set({ compiling: false });
          throw e;
        }
      },
      async cancel() {
        const project = useProjectStore.getState().project;
        if (!project) return;
        const job = await api.cancelCompile(project.id);
        set({ latest: job, compiling: false });
      },
      toggleAutoCompile() {
        set({ autoCompile: !get().autoCompile });
      },
      setAutoCompile(value) {
        set({ autoCompile: value });
      },
      clearLog() {
        set({ log: [] });
      }
    }),
    {
      name: "plume.compile.v1",
      partialize: (s) => ({ autoCompile: s.autoCompile })
    }
  )
);
