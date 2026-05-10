import type { DiffSummary } from "./diff";

export type AgentRuntimeKind = "codex" | "claude" | "fallback-api";
export type AgentMode = "suggest" | "edit-shadow";

export type RuntimeDetectionItem = {
  available: boolean;
  binaryPath?: string;
  userConfigFound?: boolean;
  projectConfigFound?: boolean;
  projectLocalConfigFound?: boolean;
  skillsFound?: boolean;
  agentsFound?: boolean;
  configured?: boolean;
  displayName: string;
  helpProbeOk?: boolean;
};

export type RuntimeDetectionResult = {
  codex: RuntimeDetectionItem;
  claude: RuntimeDetectionItem;
  fallbackApi: RuntimeDetectionItem;
};

export type FallbackProviderConfig = {
  providerType: "openai-compatible" | "anthropic-compatible";
  baseUrl: string;
  apiKey: string;
  model: string;
};

export type StartAgentSessionInput = {
  projectId: string;
  runtime: AgentRuntimeKind;
  mode: AgentMode;
  selectedFiles?: string[];
  fallbackConfig?: FallbackProviderConfig;
};

export type AgentMessage = {
  text: string;
  context?: {
    currentFile?: string;
    selection?: {
      startLine: number;
      endLine: number;
    };
    diagnostics?: unknown[];
  };
};

export type AgentSessionInfo = {
  sessionId: string;
  projectId: string;
  runtime: AgentRuntimeKind;
  mode: AgentMode;
  status: "created" | "running" | "done" | "stopped" | "error";
  selectedFiles: string[];
  createdAt: string;
  diff?: DiffSummary;
  lastReply?: string;
};
