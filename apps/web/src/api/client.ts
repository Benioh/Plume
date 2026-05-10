import type {
  AgentMessage,
  ApiResponse,
  CompileJob,
  CompileRequest,
  CreateFileInput,
  CreateProjectInput,
  DiffSummary,
  FileTreeNode,
  ForwardSynctexInput,
  ForwardSynctexResult,
  InverseSynctexInput,
  InverseSynctexResult,
  OpenPathInput,
  PatchDecisionInput,
  PatchDecisionResult,
  ProjectSummary,
  ReadFileResponse,
  RenameFileInput,
  RuntimeDetectionResult,
  SaveFileInput,
  StartAgentSessionInput,
  AgentSessionInfo,
  PaperOutline,
  UploadAssetResponse,
  PdfArtifactInfo
} from "@plume/shared";
import type { UpdateProjectSettingsInput, SearchResult } from "@plume/shared";

const API_BASE = import.meta.env.VITE_API_BASE ?? browserProxyBase();

function browserProxyBase(): string {
  if (typeof window === "undefined") {
    return "";
  }
  const match = window.location.pathname.match(/^(.*\/proxy\/5173)(?:\/.*)?$/);
  return match?.[1] ?? "";
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: init?.body instanceof FormData ? init.headers : { "Content-Type": "application/json", ...init?.headers }
  });
  const payload = (await response.json().catch(() => undefined)) as ApiResponse<T> | undefined;
  if (!response.ok || !payload?.ok) {
    throw new Error(payload && !payload.ok ? payload.error : `Request failed: ${response.status}`);
  }
  return payload.data;
}

export const api = {
  health: () => request<{ status: string }>("/api/health"),
  listProjects: () => request<ProjectSummary[]>("/api/projects"),
  forgetProject: (projectId: string) => request<{ forgotten: true }>(`/api/projects/${projectId}/forget`, { method: "POST" }),
  createProject: (input: CreateProjectInput) => request<ProjectSummary>("/api/projects/create", { method: "POST", body: JSON.stringify(input) }),
  openPath: (input: OpenPathInput) => request<ProjectSummary>("/api/projects/open-path", { method: "POST", body: JSON.stringify(input) }),
  importZip: (file: File, targetParentPath: string, name?: string) => {
    const form = new FormData();
    form.append("targetParentPath", targetParentPath);
    if (name) form.append("name", name);
    form.append("file", file);
    return request<ProjectSummary>("/api/projects/import-zip", { method: "POST", body: form });
  },
  uploadAssets: (projectId: string, files: File[], targetDir: string) => {
    const form = new FormData();
    form.append("targetDir", targetDir);
    for (const file of files) {
      form.append("file", file);
    }
    return request<UploadAssetResponse[]>(`/api/projects/${projectId}/asset/upload`, { method: "POST", body: form });
  },
  project: (projectId: string) => request<ProjectSummary>(`/api/projects/${projectId}`),
  updateProjectSettings: (projectId: string, input: UpdateProjectSettingsInput) => request<ProjectSummary>(`/api/projects/${projectId}/settings`, { method: "PATCH", body: JSON.stringify(input) }),
  tree: (projectId: string) => request<FileTreeNode[]>(`/api/projects/${projectId}/tree`),
  search: (projectId: string, query: string) => request<SearchResult[]>(`/api/projects/${projectId}/search?q=${encodeURIComponent(query)}`),
  outline: (projectId: string) => request<PaperOutline>(`/api/projects/${projectId}/outline`),
  readFile: (projectId: string, filePath: string) => request<ReadFileResponse>(`/api/projects/${projectId}/file?path=${encodeURIComponent(filePath)}`),
  saveFile: (projectId: string, input: SaveFileInput) => request<ReadFileResponse>(`/api/projects/${projectId}/file`, { method: "PUT", body: JSON.stringify(input) }),
  createFile: (projectId: string, input: CreateFileInput) => request<FileTreeNode[]>(`/api/projects/${projectId}/file`, { method: "POST", body: JSON.stringify(input) }),
  renameFile: (projectId: string, input: RenameFileInput) => request<FileTreeNode[]>(`/api/projects/${projectId}/file/rename`, { method: "PATCH", body: JSON.stringify(input) }),
  deleteFile: (projectId: string, filePath: string) => request<FileTreeNode[]>(`/api/projects/${projectId}/file?path=${encodeURIComponent(filePath)}`, { method: "DELETE" }),
  compile: (projectId: string, input: CompileRequest) => request<CompileJob>(`/api/projects/${projectId}/compile`, { method: "POST", body: JSON.stringify(input) }),
  cancelCompile: (projectId: string) => request<CompileJob | null>(`/api/projects/${projectId}/compile/cancel`, { method: "POST" }),
  latestCompile: (projectId: string) => request<CompileJob | null>(`/api/projects/${projectId}/compile/latest`),
  pdfArtifactInfo: (projectId: string) => request<PdfArtifactInfo>(`/api/projects/${projectId}/pdf/artifact-info`),
  compileLog: (projectId: string) => request<string>(`/api/projects/${projectId}/compile/log`),
  synctexForward: (projectId: string, input: ForwardSynctexInput) => request<ForwardSynctexResult>(`/api/projects/${projectId}/synctex/forward`, { method: "POST", body: JSON.stringify(input) }),
  synctexInverse: (projectId: string, input: InverseSynctexInput) => request<InverseSynctexResult>(`/api/projects/${projectId}/synctex/inverse`, { method: "POST", body: JSON.stringify(input) }),
  detectRuntimes: (projectId?: string) => request<RuntimeDetectionResult>(`/api/agent/runtimes/detect${projectId ? `?projectId=${projectId}` : ""}`),
  createAgentSession: (input: StartAgentSessionInput) => request<AgentSessionInfo>("/api/agent/sessions", { method: "POST", body: JSON.stringify(input) }),
  sendAgentMessage: (sessionId: string, input: AgentMessage) => request<AgentSessionInfo>(`/api/agent/sessions/${sessionId}/messages`, { method: "POST", body: JSON.stringify(input) }),
  agentDiff: (sessionId: string) => request<DiffSummary>(`/api/agent/sessions/${sessionId}/diff`),
  stopAgent: (sessionId: string) => request<{ stopped: true }>(`/api/agent/sessions/${sessionId}/stop`, { method: "POST" }),
  disposeAgent: (sessionId: string) => request<{ deleted: true }>(`/api/agent/sessions/${sessionId}`, { method: "DELETE" }),
  acceptPatch: (sessionId: string, input: PatchDecisionInput) => request<PatchDecisionResult>(`/api/agent/sessions/${sessionId}/patch/accept`, { method: "POST", body: JSON.stringify(input) }),
  rejectPatch: (sessionId: string, input: PatchDecisionInput) => request<PatchDecisionResult>(`/api/agent/sessions/${sessionId}/patch/reject`, { method: "POST", body: JSON.stringify(input) })
};

export function pdfUrl(projectId: string, version?: string) {
  return `${API_BASE}/api/projects/${projectId}/pdf/latest${version ? `?v=${version}` : ""}`;
}

export function assetUrl(projectId: string, filePath: string, version?: string | number) {
  const query = new URLSearchParams({ path: filePath });
  if (version !== undefined) {
    query.set("v", String(version));
  }
  return `${API_BASE}/api/projects/${projectId}/asset?${query.toString()}`;
}
