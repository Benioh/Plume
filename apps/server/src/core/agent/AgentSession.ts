import type { AgentRuntimeKind, AgentSessionInfo, AgentMode } from "@plume/shared";

export type NativeProcessHandle = {
  done: Promise<void>;
  stop(): Promise<void>;
};

export type AgentSessionRecord = AgentSessionInfo & {
  workspacePath: string;
  sessionPath: string;
  fallbackConfig?: import("@plume/shared").FallbackProviderConfig;
  process?: NativeProcessHandle;
};

export function createSessionInfo(input: {
  sessionId: string;
  projectId: string;
  runtime: AgentRuntimeKind;
  mode: AgentMode;
  selectedFiles: string[];
  workspacePath: string;
  sessionPath: string;
  fallbackConfig?: import("@plume/shared").FallbackProviderConfig;
}): AgentSessionRecord {
  return {
    sessionId: input.sessionId,
    projectId: input.projectId,
    runtime: input.runtime,
    mode: input.mode,
    status: "created",
    selectedFiles: input.selectedFiles,
    createdAt: new Date().toISOString(),
    workspacePath: input.workspacePath,
    sessionPath: input.sessionPath,
    fallbackConfig: input.fallbackConfig
  };
}
