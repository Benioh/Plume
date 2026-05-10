import type { AgentRuntimeKind } from "../types/agent";
import type { CompileJob, LatexDiagnostic } from "../types/compile";
import type { DiffSummary } from "../types/diff";

export type CompileEvent =
  | { type: "compile:start"; projectId: string; jobId: string }
  | { type: "compile:stdout"; projectId: string; jobId: string; text: string }
  | { type: "compile:stderr"; projectId: string; jobId: string; text: string }
  | { type: "compile:diagnostics"; projectId: string; jobId: string; diagnostics: LatexDiagnostic[] }
  | { type: "compile:success"; projectId: string; jobId: string; pdfUrl: string }
  | { type: "compile:failed"; projectId: string; jobId: string; diagnostics: LatexDiagnostic[] }
  | { type: "compile:job"; projectId: string; job: CompileJob };

export type FileEvent =
  | { type: "file:changed"; projectId: string; path: string; source: "user" | "agent" | "external" }
  | { type: "file:created"; projectId: string; path: string }
  | { type: "file:deleted"; projectId: string; path: string }
  | { type: "file:renamed"; projectId: string; oldPath: string; newPath: string };

export type AgentEvent =
  | { type: "agent:start"; sessionId: string; runtime: AgentRuntimeKind }
  | { type: "agent:stdout"; sessionId: string; text: string }
  | { type: "agent:stderr"; sessionId: string; text: string }
  | { type: "agent:delta"; sessionId: string; text: string }
  | { type: "agent:tool"; sessionId: string; name: string; status: "start" | "end" | "error"; detail?: string }
  | { type: "agent:diff"; sessionId: string; summary: DiffSummary }
  | { type: "agent:done"; sessionId: string }
  | { type: "agent:error"; sessionId: string; message: string };

export type ServerEvent = CompileEvent | FileEvent | AgentEvent;
