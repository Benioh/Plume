import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { ProjectManager } from "../project/ProjectManager";
import { shouldIgnoreForAgent } from "../files/IgnoreRules";
import { SnapshotService } from "../diff/SnapshotService";

export type AgentWorkspace = {
  sessionId: string;
  projectId: string;
  sessionPath: string;
  workspacePath: string;
  selectedFiles: string[];
};

export class AgentWorkspaceService {
  private sessions = new Map<string, AgentWorkspace>();
  private snapshots = new SnapshotService();

  constructor(private projects: ProjectManager) {}

  async create(projectId: string, selectedFiles: string[] = []): Promise<AgentWorkspace> {
    const project = this.projects.get(projectId);
    const sessionId = `s_${randomUUID()}`;
    const sessionPath = path.join(project.rootPath, ".plume", "sessions", `agent_${sessionId}`);
    const workspacePath = path.join(sessionPath, "workspace");
    const session: AgentWorkspace = { sessionId, projectId, sessionPath, workspacePath, selectedFiles };
    await this.restoreWorkspace(session);
    const snapshot = await this.snapshots.snapshot(project.rootPath);
    await this.snapshots.writeSnapshot(sessionPath, snapshot);
    this.sessions.set(sessionId, session);
    return session;
  }

  getSession(sessionId: string): AgentWorkspace {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error("Unknown agent session");
    }
    return session;
  }

  async restoreWorkspace(session: AgentWorkspace): Promise<void> {
    const project = this.projects.get(session.projectId);
    await fs.mkdir(session.workspacePath, { recursive: true });
    await copyProject(project.rootPath, session.workspacePath);
  }
}

async function copyProject(fromRoot: string, toRoot: string, dir = ""): Promise<void> {
  const entries = await fs.readdir(path.join(fromRoot, dir), { withFileTypes: true });
  for (const entry of entries) {
    const rel = dir ? `${dir}/${entry.name}` : entry.name;
    if (shouldIgnoreForAgent(rel)) {
      continue;
    }
    const source = path.join(fromRoot, rel);
    const target = path.join(toRoot, rel);
    if (entry.isDirectory()) {
      await fs.mkdir(target, { recursive: true });
      await copyProject(fromRoot, toRoot, rel);
    } else if (entry.isFile()) {
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.copyFile(source, target);
    }
  }
}
