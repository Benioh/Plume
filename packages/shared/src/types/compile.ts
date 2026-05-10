import type { CompileProfileId } from "./project";

export type CompileReason = "manual" | "autosave" | "agent";
export type CompileStatus = "idle" | "queued" | "compiling" | "success" | "failed" | "canceled";

export type LatexDiagnostic = {
  severity: "error" | "warning" | "info";
  filePath?: string;
  line?: number;
  column?: number;
  message: string;
  raw: string;
};

export type CompileRequest = {
  rootFile?: string;
  profile?: CompileProfileId;
  reason: CompileReason;
};

export type CompileJob = {
  projectId: string;
  jobId: string;
  status: CompileStatus;
  reason: CompileReason;
  rootFile: string;
  profile: CompileProfileId;
  startedAt?: string;
  finishedAt?: string;
  diagnostics: LatexDiagnostic[];
  pdfUrl?: string;
  log?: string;
  error?: string;
};

export type CompileProfile = {
  id: CompileProfileId;
  label: string;
  command: string;
  args: string[];
};

export type PdfArtifactInfo = {
  exists: boolean;
  fileName?: string;
  updatedAt?: string;
};
