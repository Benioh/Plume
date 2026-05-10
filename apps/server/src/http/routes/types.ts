import { ProjectManager } from "../../core/project/ProjectManager";
import { FileService } from "../../core/files/FileService";
import { CompileService } from "../../core/compile/CompileService";
import { PdfArtifactService } from "../../core/pdf/PdfArtifactService";
import { SynctexService } from "../../core/synctex/SynctexService";
import { RuntimeDetector } from "../../core/agent/RuntimeDetector";
import { AgentWorkspaceService } from "../../core/agent/AgentWorkspaceService";
import { AgentSessionManager } from "../../core/agent/AgentSessionManager";
import { PatchService } from "../../core/diff/PatchService";
import { ProjectScanner } from "../../core/project/ProjectScanner";
import { FileWatcherRegistry } from "../../core/files/FileWatcher";
import type { WsHub } from "../ws/wsServer";

export type Services = {
  projects: ProjectManager;
  files: FileService;
  compiles: CompileService;
  pdfs: PdfArtifactService;
  synctex: SynctexService;
  runtimes: RuntimeDetector;
  workspaces: AgentWorkspaceService;
  agents: AgentSessionManager;
  patches: PatchService;
  scanner: ProjectScanner;
  watchers: FileWatcherRegistry;
  ws: WsHub;
};
