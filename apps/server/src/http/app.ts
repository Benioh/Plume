import Fastify from "fastify";
import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import websocket from "@fastify/websocket";
import type WebSocket from "ws";
import { logger, redact } from "../logger";
import { ProjectManager } from "../core/project/ProjectManager";
import { FileService } from "../core/files/FileService";
import { CompileService } from "../core/compile/CompileService";
import { PdfArtifactService } from "../core/pdf/PdfArtifactService";
import { SynctexService } from "../core/synctex/SynctexService";
import { RuntimeDetector } from "../core/agent/RuntimeDetector";
import { AgentWorkspaceService } from "../core/agent/AgentWorkspaceService";
import { AgentSessionManager } from "../core/agent/AgentSessionManager";
import { PatchService } from "../core/diff/PatchService";
import { ProjectScanner } from "../core/project/ProjectScanner";
import { FileWatcherRegistry } from "../core/files/FileWatcher";
import { WsHub } from "./ws/wsServer";
import { projectRoutes } from "./routes/project.routes";
import { fileRoutes } from "./routes/file.routes";
import { compileRoutes } from "./routes/compile.routes";
import { synctexRoutes } from "./routes/synctex.routes";
import { agentRoutes } from "./routes/agent.routes";
import { settingsRoutes } from "./routes/settings.routes";
import type { Services } from "./routes/types";

export async function buildApp() {
  const app = Fastify({ logger: false, bodyLimit: 20 * 1024 * 1024 });
  await app.register(cors, { origin: true });
  await app.register(multipart, { limits: { fileSize: 50 * 1024 * 1024 } });
  await app.register(websocket);

  const ws = new WsHub();
  const projects = new ProjectManager();
  await projects.init();
  const files = new FileService(projects);
  const pdfs = new PdfArtifactService(projects);
  const services: Services = {
    projects,
    files,
    pdfs,
    ws,
    compiles: undefined as unknown as CompileService,
    synctex: undefined as unknown as SynctexService,
    runtimes: undefined as unknown as RuntimeDetector,
    workspaces: undefined as unknown as AgentWorkspaceService,
    agents: undefined as unknown as AgentSessionManager,
    patches: undefined as unknown as PatchService,
    scanner: new ProjectScanner(),
    watchers: new FileWatcherRegistry()
  };
  services.compiles = new CompileService(projects, pdfs, ws);
  services.synctex = new SynctexService(projects, pdfs);
  services.runtimes = new RuntimeDetector(projects);
  services.workspaces = new AgentWorkspaceService(projects);
  services.agents = new AgentSessionManager(projects, services.workspaces, ws);
  services.patches = new PatchService(projects, services.workspaces);

  app.get("/api/health", async () => ({ ok: true, data: { status: "ok" } }));
  app.get("/ws", { websocket: true }, (socket) => {
    ws.add(socket as unknown as WebSocket);
  });

  await projectRoutes(app, services);
  await fileRoutes(app, services);
  await compileRoutes(app, services);
  await synctexRoutes(app, services);
  await agentRoutes(app, services);
  await settingsRoutes(app);

  app.setErrorHandler((error: Error & { statusCode?: number }, _request, reply) => {
    logger.warn("request failed", { message: error.message });
    reply.status(error.statusCode && error.statusCode >= 400 ? error.statusCode : 400).send({
      ok: false,
      error: redact(error.message)
    });
  });

  return app;
}
