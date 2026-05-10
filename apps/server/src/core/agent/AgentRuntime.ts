import type { AgentMessage, AgentSessionInfo, RuntimeDetectionResult, StartAgentSessionInput } from "@plume/shared";

export interface AgentRuntime {
  detect(projectId?: string): Promise<RuntimeDetectionResult>;
  startSession(input: StartAgentSessionInput): Promise<AgentSessionInfo>;
  sendMessage(sessionId: string, message: AgentMessage): Promise<AgentSessionInfo>;
  stopSession(sessionId: string): Promise<void>;
  disposeSession(sessionId: string): Promise<void>;
}

export function buildPrompt(message: AgentMessage): string {
  const selection = message.context?.selection
    ? `\nCurrent selection: lines ${message.context.selection.startLine}-${message.context.selection.endLine}.`
    : "";
  const currentFile = message.context?.currentFile ? `\nCurrent file: ${message.context.currentFile}.` : "";
  return `You are editing a LaTeX paper project inside Plume.

Rules:
1. Only read and modify files inside the current working directory.
2. Do not modify .plume internal files unless explicitly asked.
3. Keep LaTeX compilable.
4. Preserve labels, citations, figure paths, table references, and comments unless there is a reason to change them.
5. Prefer minimal patches.
6. After editing, summarize modified files and the rationale.
7. Do not expose secrets or local absolute paths in the final answer.
8. If the paper is Chinese, preserve Chinese academic writing style and do not translate unless asked.
${currentFile}${selection}

User request:
${message.text}`;
}
