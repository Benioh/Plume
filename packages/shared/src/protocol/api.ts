import type { AgentMessage, AgentSessionInfo, RuntimeDetectionResult, StartAgentSessionInput } from "../types/agent";
import type { CompileJob, CompileRequest, PdfArtifactInfo } from "../types/compile";
import type { PatchDecisionInput, PatchDecisionResult } from "../types/diff";
import type { CreateFileInput, FileTreeNode, ReadFileResponse, RenameFileInput, SaveFileInput, SearchResult, UploadAssetResponse } from "../types/file";
import type { PaperOutline } from "../types/paper";
import type { CreateProjectInput, OpenPathInput, ProjectSummary, UpdateProjectSettingsInput } from "../types/project";
import type { ForwardSynctexInput, ForwardSynctexResult, InverseSynctexInput, InverseSynctexResult } from "../types/synctex";

export type ApiSuccess<T> = { ok: true; data: T };
export type ApiFailure = { ok: false; error: string };
export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

export type ApiShape = {
  createProject: { input: CreateProjectInput; output: ProjectSummary };
  openProjectPath: { input: OpenPathInput; output: ProjectSummary };
  getProject: { output: ProjectSummary };
  updateProjectSettings: { input: UpdateProjectSettingsInput; output: ProjectSummary };
  getProjectTree: { output: FileTreeNode[] };
  readFile: { output: ReadFileResponse };
  saveFile: { input: SaveFileInput; output: ReadFileResponse };
  createFile: { input: CreateFileInput; output: FileTreeNode[] };
  uploadAsset: { output: UploadAssetResponse[] };
  renameFile: { input: RenameFileInput; output: FileTreeNode[] };
  deleteFile: { output: FileTreeNode[] };
  searchFiles: { output: SearchResult[] };
  compile: { input: CompileRequest; output: CompileJob };
  latestCompile: { output: CompileJob | null };
  pdfArtifactInfo: { output: PdfArtifactInfo };
  paperOutline: { output: PaperOutline };
  synctexForward: { input: ForwardSynctexInput; output: ForwardSynctexResult };
  synctexInverse: { input: InverseSynctexInput; output: InverseSynctexResult };
  detectRuntimes: { output: RuntimeDetectionResult };
  createAgentSession: { input: StartAgentSessionInput; output: AgentSessionInfo };
  sendAgentMessage: { input: AgentMessage; output: AgentSessionInfo };
  patchAccept: { input: PatchDecisionInput; output: PatchDecisionResult };
  patchReject: { input: PatchDecisionInput; output: PatchDecisionResult };
};
