export type DiffSummary = {
  sessionId: string;
  files: FileDiff[];
};

export type FileDiff = {
  path: string;
  status: "modified" | "added" | "deleted" | "renamed";
  oldPath?: string;
  hunks: DiffHunk[];
  conflict?: boolean;
  baselineHash?: string;
  currentHash?: string;
};

export type DiffHunk = {
  id: string;
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  lines: DiffLine[];
};

export type DiffLine = {
  type: "context" | "add" | "delete";
  oldLineNumber?: number;
  newLineNumber?: number;
  content: string;
};

export type PatchScope = "all" | "file" | "hunk";

export type PatchDecisionInput = {
  scope: PatchScope;
  filePath?: string;
  hunkId?: string;
};

export type PatchDecisionResult = {
  ok: boolean;
  message?: string;
  diff?: DiffSummary;
};
