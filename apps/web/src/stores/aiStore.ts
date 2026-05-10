import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  AgentRuntimeKind,
  AgentSessionInfo,
  DiffSummary,
  FallbackProviderConfig,
  RuntimeDetectionResult,
  ServerEvent
} from "@plume/shared";
import { api } from "../api/client";
import { useEditorStore } from "./editorStore";
import { useProjectStore } from "./projectStore";

const MAX_LOG_CHUNKS = 4000;

export type AgentToolEntry = { name: string; detail?: string };

export type AiMessage = {
  id: string;
  role: "user" | "agent" | "system";
  text: string;
  timestamp: number;
  diffSnapshot?: DiffSummary;
  streaming?: boolean;
  sessionId?: string;
  tools?: AgentToolEntry[];
};

export type ConversationStatus = "idle" | "running" | "error" | "stopped";

export type Conversation = {
  id: string;
  title: string;
  runtime: AgentRuntimeKind;
  fallbackConfig: FallbackProviderConfig;
  sessionId?: string;
  diff?: DiffSummary;
  messages: AiMessage[];
  log: string[];
  pending: boolean;
  status: ConversationStatus;
};

type AiState = {
  open: boolean;
  detections?: RuntimeDetectionResult;
  conversations: Conversation[];
  activeId?: string;
  defaultRuntime: AgentRuntimeKind;
  defaultRuntimeChosen: boolean;
  defaultFallbackConfig: FallbackProviderConfig;

  setOpen(open: boolean): void;
  detect(): Promise<void>;
  newConversation(runtime?: AgentRuntimeKind): string;
  closeConversation(id: string): Promise<void>;
  setActive(id: string): void;
  setRuntime(id: string, runtime: AgentRuntimeKind): boolean;
  setFallbackConfig(id: string, config: Partial<FallbackProviderConfig>): void;
  setDefaultFallbackConfig(config: Partial<FallbackProviderConfig>): void;
  send(id: string, text: string): Promise<void>;
  handleEvent(event: ServerEvent): void;

  acceptAll(id: string): Promise<void>;
  rejectAll(id: string): Promise<void>;
  acceptFile(id: string, filePath: string): Promise<void>;
  rejectFile(id: string, filePath: string): Promise<void>;
  acceptHunk(id: string, filePath: string, hunkId: string): Promise<void>;
  rejectHunk(id: string, filePath: string, hunkId: string): Promise<void>;
  clearMessages(id: string): void;
  clearLog(id: string): void;
};

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

const RUNTIME_LABEL: Record<AgentRuntimeKind, string> = {
  codex: "Codex",
  claude: "Claude",
  "fallback-api": "Fallback"
};

function pickAutoRuntime(detections: RuntimeDetectionResult): AgentRuntimeKind {
  if (detections.codex.available) return "codex";
  if (detections.claude.available) return "claude";
  return "fallback-api";
}

function defaultFallbackConfigInit(): FallbackProviderConfig {
  return {
    providerType: "openai-compatible",
    baseUrl: "",
    apiKey: "",
    model: ""
  };
}

function nextTitle(conversations: Conversation[], runtime: AgentRuntimeKind): string {
  const label = RUNTIME_LABEL[runtime];
  let n = 1;
  const taken = new Set(conversations.map((c) => c.title));
  while (taken.has(`${label} ${n}`)) n += 1;
  return `${label} ${n}`;
}

function makeConversation(
  runtime: AgentRuntimeKind,
  title: string,
  fallback: FallbackProviderConfig
): Conversation {
  return {
    id: newId(),
    title,
    runtime,
    fallbackConfig: { ...fallback },
    messages: [],
    log: [],
    pending: false,
    status: "idle"
  };
}

function autoOpenChangedFile(previous: DiffSummary | undefined, next: DiffSummary): void {
  if (!next.files.length) return;
  const editor = useEditorStore.getState();
  if (editor.dirty) return;
  const previousPaths = new Set(previous?.files.map((f) => f.path) ?? []);
  const currentInDiff = editor.currentFile && next.files.some((f) => f.path === editor.currentFile);
  if (currentInDiff) return;
  const target = next.files.find((f) => !previousPaths.has(f.path)) ?? next.files[0];
  void editor.openFile(target.path).catch(() => undefined);
}

async function saveDirtyEditorBeforePatch(): Promise<void> {
  const editor = useEditorStore.getState();
  if (editor.dirty) {
    await editor.save();
  }
}

function assertPatchAccepted(result: { ok: boolean; message?: string }): void {
  if (!result.ok) {
    throw new Error(result.message ?? "Patch could not be applied.");
  }
}

export const useAiStore = create<AiState>()(
  persist(
    (set, get) => {
      const updateConversation = (id: string, updater: (c: Conversation) => Conversation) => {
        set((s) => ({
          conversations: s.conversations.map((c) => (c.id === id ? updater(c) : c))
        }));
      };

      const findById = (id: string): Conversation | undefined =>
        get().conversations.find((c) => c.id === id);

      const findBySessionId = (sessionId: string): Conversation | undefined =>
        get().conversations.find((c) => c.sessionId === sessionId);

      const ensureActive = () => {
        const { conversations, activeId } = get();
        if (activeId && conversations.some((c) => c.id === activeId)) return;
        set({ activeId: conversations[0]?.id });
      };

      const startSessionFor = async (id: string): Promise<AgentSessionInfo> => {
        const conv = findById(id);
        if (!conv) throw new Error("Conversation not found.");
        const project = useProjectStore.getState().project;
        if (!project) {
          throw new Error("Open a project first.");
        }
        if (conv.runtime === "fallback-api") {
          const cfg = conv.fallbackConfig;
          const missing: string[] = [];
          if (!cfg.baseUrl) missing.push("base URL");
          if (!cfg.apiKey) missing.push("API key");
          if (!cfg.model) missing.push("model");
          if (missing.length > 0) {
            throw new Error(
              `Fallback API requires ${missing.join(", ")}. Click the gear next to Fallback to configure.`
            );
          }
        }
        const currentFile = useEditorStore.getState().currentFile;
        const session = await api.createAgentSession({
          projectId: project.id,
          runtime: conv.runtime,
          mode: conv.runtime === "fallback-api" ? "suggest" : "edit-shadow",
          selectedFiles: currentFile ? [currentFile] : [],
          fallbackConfig: conv.runtime === "fallback-api" ? conv.fallbackConfig : undefined
        });
        updateConversation(id, (c) => ({
          ...c,
          sessionId: session.sessionId,
          diff: session.diff
        }));
        return session;
      };

      const refreshDiffFor = (id: string, diff: DiffSummary | undefined) => {
        const previous = findById(id)?.diff;
        updateConversation(id, (c) => ({ ...c, diff }));
        if (diff) autoOpenChangedFile(previous, diff);
      };

      return {
        open: false,
        conversations: [],
        defaultRuntime: "codex",
        defaultRuntimeChosen: false,
        defaultFallbackConfig: defaultFallbackConfigInit(),

        setOpen(open) {
          set({ open });
        },

        async detect() {
          const projectId = useProjectStore.getState().project?.id;
          const detections = await api.detectRuntimes(projectId);
          const update: Partial<AiState> = { detections };
          if (!get().defaultRuntimeChosen) {
            update.defaultRuntime = pickAutoRuntime(detections);
          }
          set(update);
        },

        newConversation(runtime) {
          const state = get();
          const chosen = runtime ?? state.defaultRuntime;
          const conv = makeConversation(
            chosen,
            nextTitle(state.conversations, chosen),
            state.defaultFallbackConfig
          );
          set({
            conversations: [...state.conversations, conv],
            activeId: conv.id,
            defaultRuntime: chosen,
            defaultRuntimeChosen: true
          });
          return conv.id;
        },

        async closeConversation(id) {
          const conv = findById(id);
          if (!conv) return;
          if (conv.sessionId) {
            try {
              await api.disposeAgent(conv.sessionId);
            } catch {
              /* ignore — backend may already have disposed */
            }
          }
          set((s) => ({
            conversations: s.conversations.filter((c) => c.id !== id),
            activeId: s.activeId === id ? undefined : s.activeId
          }));
          ensureActive();
        },

        setActive(id) {
          if (findById(id)) set({ activeId: id });
        },

        setRuntime(id, runtime) {
          const conv = findById(id);
          if (!conv) return false;
          if (conv.sessionId) return false;
          updateConversation(id, (c) => {
            const previousLabel = RUNTIME_LABEL[c.runtime];
            const stillNamedDefault = c.title.startsWith(`${previousLabel} `);
            const nextTitleVal = stillNamedDefault
              ? nextTitle(
                  get().conversations.filter((other) => other.id !== id),
                  runtime
                )
              : c.title;
            return { ...c, runtime, title: nextTitleVal };
          });
          set({ defaultRuntime: runtime, defaultRuntimeChosen: true });
          return true;
        },

        setFallbackConfig(id, partial) {
          updateConversation(id, (c) => ({
            ...c,
            fallbackConfig: { ...c.fallbackConfig, ...partial }
          }));
          set((s) => ({
            defaultFallbackConfig: { ...s.defaultFallbackConfig, ...partial }
          }));
        },

        setDefaultFallbackConfig(partial) {
          set((s) => ({ defaultFallbackConfig: { ...s.defaultFallbackConfig, ...partial } }));
        },

        async send(id, text) {
          const trimmed = text.trim();
          if (!trimmed) return;
          let conv = findById(id);
          if (!conv) return;

          updateConversation(id, (c) => ({
            ...c,
            messages: [
              ...c.messages,
              { id: newId(), role: "user", text: trimmed, timestamp: Date.now() }
            ],
            pending: true,
            status: "running"
          }));

          if (!conv.sessionId) {
            try {
              await startSessionFor(id);
            } catch (e) {
              const msg = (e as Error).message;
              updateConversation(id, (c) => ({
                ...c,
                pending: false,
                status: "error",
                messages: [
                  ...c.messages,
                  { id: newId(), role: "system", text: `Failed to start agent: ${msg}`, timestamp: Date.now() }
                ]
              }));
              return;
            }
            conv = findById(id);
            if (!conv?.sessionId) {
              updateConversation(id, (c) => ({ ...c, pending: false, status: "error" }));
              return;
            }
          }

          const sessionId = conv.sessionId!;
          const editor = useEditorStore.getState();
          const agentMsgId = newId();
          updateConversation(id, (c) => ({
            ...c,
            messages: [
              ...c.messages,
              {
                id: agentMsgId,
                role: "agent",
                text: "",
                timestamp: Date.now(),
                streaming: true,
                sessionId,
                tools: []
              }
            ]
          }));

          try {
            const updated = await api.sendAgentMessage(sessionId, {
              text: trimmed,
              context: {
                currentFile: editor.currentFile,
                selection: { startLine: editor.cursorLine, endLine: editor.cursorLine },
                diagnostics: editor.diagnostics
              }
            });

            updateConversation(id, (c) => {
              const previousDiff = c.diff;
              const messages = c.messages.map((m) => {
                if (m.id !== agentMsgId) return m;
                if (updated.status === "error") {
                  return {
                    ...m,
                    role: "system" as const,
                    text: updated.lastReply?.trim() || "Agent failed.",
                    streaming: false,
                    diffSnapshot: updated.diff
                  };
                }
                const finalText =
                  m.text.trim() ||
                  updated.lastReply?.trim() ||
                  (updated.diff?.files.length
                    ? `Proposed changes to ${updated.diff.files.length} file(s).`
                    : "No reply or file changes.");
                return { ...m, text: finalText, streaming: false, diffSnapshot: updated.diff };
              });
              if (updated.diff) {
                queueMicrotask(() => autoOpenChangedFile(previousDiff, updated.diff!));
              }
              return {
                ...c,
                pending: false,
                status: updated.status === "error" ? "error" : "idle",
                diff: updated.diff,
                messages
              };
            });
          } catch (e) {
            const msg = (e as Error).message;
            updateConversation(id, (c) => ({
              ...c,
              pending: false,
              status: "error",
              messages: c.messages.map((m) =>
                m.id === agentMsgId
                  ? { ...m, role: "system" as const, text: `Error: ${msg}`, streaming: false }
                  : m
              )
            }));
          }
        },

        handleEvent(event) {
          if (
            event.type === "agent:stdout" ||
            event.type === "agent:stderr" ||
            event.type === "agent:delta" ||
            event.type === "agent:tool" ||
            event.type === "agent:done" ||
            event.type === "agent:error" ||
            event.type === "agent:diff" ||
            event.type === "agent:start"
          ) {
            const conv = findBySessionId(event.sessionId);
            if (!conv) return;

            if (event.type === "agent:stdout" || event.type === "agent:stderr") {
              updateConversation(conv.id, (c) => {
                const log = [...c.log, event.text];
                if (log.length > MAX_LOG_CHUNKS) log.splice(0, log.length - MAX_LOG_CHUNKS);
                return { ...c, log };
              });
              return;
            }

            if (event.type === "agent:delta") {
              updateConversation(conv.id, (c) => ({
                ...c,
                messages: c.messages.map((m) =>
                  m.streaming && m.role === "agent" && m.sessionId === event.sessionId
                    ? { ...m, text: m.text + event.text }
                    : m
                )
              }));
              return;
            }

            if (event.type === "agent:tool" && event.status === "start") {
              updateConversation(conv.id, (c) => ({
                ...c,
                messages: c.messages.map((m) =>
                  m.streaming && m.role === "agent" && m.sessionId === event.sessionId
                    ? { ...m, tools: [...(m.tools ?? []), { name: event.name, detail: event.detail }] }
                    : m
                )
              }));
              return;
            }

            if (event.type === "agent:done") {
              updateConversation(conv.id, (c) => ({
                ...c,
                messages: c.messages.map((m) =>
                  m.streaming && m.role === "agent" && m.sessionId === event.sessionId
                    ? { ...m, streaming: false }
                    : m
                )
              }));
              return;
            }

            if (event.type === "agent:error") {
              const msg = event.message;
              updateConversation(conv.id, (c) => ({
                ...c,
                pending: false,
                status: "error",
                messages: c.messages.map((m) =>
                  m.streaming && m.sessionId === event.sessionId
                    ? { ...m, role: "system" as const, text: `Error: ${msg}`, streaming: false }
                    : m
                )
              }));
              return;
            }

            if (event.type === "agent:diff") {
              refreshDiffFor(conv.id, event.summary);
              return;
            }
          }
        },

        async acceptAll(id) {
          const conv = findById(id);
          if (!conv?.sessionId) return;
          await saveDirtyEditorBeforePatch();
          const result = await api.acceptPatch(conv.sessionId, { scope: "all" });
          updateConversation(id, (c) => ({ ...c, diff: result.diff }));
          assertPatchAccepted(result);
          await useProjectStore.getState().refreshTree();
          const current = useEditorStore.getState().currentFile;
          if (current) {
            await useEditorStore.getState().openFile(current).catch(() => undefined);
          }
        },

        async rejectAll(id) {
          const conv = findById(id);
          if (!conv?.sessionId) return;
          const result = await api.rejectPatch(conv.sessionId, { scope: "all" });
          updateConversation(id, (c) => ({ ...c, diff: result.diff }));
        },

        async acceptFile(id, filePath) {
          const conv = findById(id);
          if (!conv?.sessionId) return;
          await saveDirtyEditorBeforePatch();
          const result = await api.acceptPatch(conv.sessionId, { scope: "file", filePath });
          updateConversation(id, (c) => ({ ...c, diff: result.diff }));
          assertPatchAccepted(result);
          await useProjectStore.getState().refreshTree();
          if (useEditorStore.getState().currentFile === filePath) {
            await useEditorStore.getState().openFile(filePath).catch(() => undefined);
          }
        },

        async rejectFile(id, filePath) {
          const conv = findById(id);
          if (!conv?.sessionId) return;
          const result = await api.rejectPatch(conv.sessionId, { scope: "file", filePath });
          updateConversation(id, (c) => ({ ...c, diff: result.diff }));
        },

        async acceptHunk(id, filePath, hunkId) {
          const conv = findById(id);
          if (!conv?.sessionId) return;
          await saveDirtyEditorBeforePatch();
          const result = await api.acceptPatch(conv.sessionId, { scope: "hunk", filePath, hunkId });
          updateConversation(id, (c) => ({ ...c, diff: result.diff }));
          assertPatchAccepted(result);
          await useProjectStore.getState().refreshTree();
          if (useEditorStore.getState().currentFile === filePath) {
            await useEditorStore.getState().openFile(filePath).catch(() => undefined);
          }
        },

        async rejectHunk(id, filePath, hunkId) {
          const conv = findById(id);
          if (!conv?.sessionId) return;
          const result = await api.rejectPatch(conv.sessionId, { scope: "hunk", filePath, hunkId });
          updateConversation(id, (c) => ({ ...c, diff: result.diff }));
        },

        clearMessages(id) {
          updateConversation(id, (c) => ({ ...c, messages: [] }));
        },

        clearLog(id) {
          updateConversation(id, (c) => ({ ...c, log: [] }));
        }
      };
    },
    {
      name: "plume.ai.v2",
      partialize: (s) => ({
        defaultRuntime: s.defaultRuntime,
        defaultRuntimeChosen: s.defaultRuntimeChosen,
        defaultFallbackConfig: s.defaultFallbackConfig,
        conversations: s.conversations.map((c) => ({
          id: c.id,
          title: c.title,
          runtime: c.runtime,
          fallbackConfig: c.fallbackConfig,
          messages: [],
          log: [],
          pending: false,
          status: "idle" as const
        })),
        activeId: s.activeId
      })
    }
  )
);

export function useActiveConversation(): Conversation | undefined {
  return useAiStore((s) =>
    s.activeId ? s.conversations.find((c) => c.id === s.activeId) : undefined
  );
}
