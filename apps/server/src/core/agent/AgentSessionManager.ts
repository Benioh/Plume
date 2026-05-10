import type { AgentMessage, AgentSessionInfo, StartAgentSessionInput } from "@plume/shared";
import type { WsHub } from "../../http/ws/wsServer";
import { ProjectManager } from "../project/ProjectManager";
import { DiffService } from "../diff/DiffService";
import { AgentWorkspaceService } from "./AgentWorkspaceService";
import { createSessionInfo, type AgentSessionRecord } from "./AgentSession";
import { NativeCliRuntime } from "./NativeCliRuntime";
import { ApiFallbackRuntime } from "./ApiFallbackRuntime";

export class AgentSessionManager {
  private sessions = new Map<string, AgentSessionRecord>();
  private diffService = new DiffService();
  private fallback: ApiFallbackRuntime;

  constructor(
    private projects: ProjectManager,
    private workspaces: AgentWorkspaceService,
    private ws: WsHub
  ) {
    this.fallback = new ApiFallbackRuntime(ws);
  }

  async start(input: StartAgentSessionInput): Promise<AgentSessionInfo> {
    const workspace = await this.workspaces.create(input.projectId, input.selectedFiles ?? []);
    const session = createSessionInfo({
      sessionId: workspace.sessionId,
      projectId: input.projectId,
      runtime: input.runtime,
      mode: input.mode,
      selectedFiles: input.selectedFiles ?? [],
      workspacePath: workspace.workspacePath,
      sessionPath: workspace.sessionPath,
      fallbackConfig: input.fallbackConfig
    });
    this.sessions.set(session.sessionId, session);
    return this.publicInfo(session);
  }

  async sendMessage(sessionId: string, message: AgentMessage): Promise<AgentSessionInfo> {
    const session = this.get(sessionId);
    session.lastReply = undefined;
    try {
      if (session.runtime === "fallback-api") {
        await this.fallback.run(session, message, session.fallbackConfig);
      } else {
        const runtime = new NativeCliRuntime(session.runtime, this.ws);
        await runtime.run(session, message);
        await waitForProcessExit(session);
      }
      await this.refreshDiff(session);
      session.status = "done";
      this.ws.broadcast({ type: "agent:done", sessionId: session.sessionId });
    } catch (error) {
      session.status = "error";
      const message = error instanceof Error ? error.message : String(error);
      session.lastReply = `Error: ${message}`;
      this.ws.broadcast({ type: "agent:error", sessionId: session.sessionId, message });
    }
    return this.publicInfo(session);
  }

  async diff(sessionId: string) {
    const session = this.get(sessionId);
    return this.refreshDiff(session);
  }

  async stop(sessionId: string): Promise<void> {
    const session = this.get(sessionId);
    await session.process?.stop();
    session.status = "stopped";
  }

  async dispose(sessionId: string): Promise<void> {
    await this.stop(sessionId).catch(() => undefined);
    this.sessions.delete(sessionId);
  }

  get(sessionId: string): AgentSessionRecord {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error("Unknown agent session");
    }
    return session;
  }

  private async refreshDiff(session: AgentSessionRecord) {
    const project = this.projects.get(session.projectId);
    const diff = await this.diffService.diff(session.sessionId, project.rootPath, session.workspacePath, session.sessionPath);
    session.diff = diff;
    this.ws.broadcast({ type: "agent:diff", sessionId: session.sessionId, summary: diff });
    return diff;
  }

  private publicInfo(session: AgentSessionRecord): AgentSessionInfo {
    return {
      sessionId: session.sessionId,
      projectId: session.projectId,
      runtime: session.runtime,
      mode: session.mode,
      status: session.status,
      selectedFiles: session.selectedFiles,
      createdAt: session.createdAt,
      diff: session.diff,
      lastReply: session.lastReply
    };
  }
}

async function waitForProcessExit(session: AgentSessionRecord): Promise<void> {
  await session.process?.done;
  session.process = undefined;
}
