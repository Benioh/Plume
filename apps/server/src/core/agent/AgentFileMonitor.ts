import { DiffService } from "../diff/DiffService";

export class AgentFileMonitor {
  private diffs = new DiffService();

  diff(sessionId: string, projectRoot: string, workspaceRoot: string, sessionRoot: string) {
    return this.diffs.diff(sessionId, projectRoot, workspaceRoot, sessionRoot);
  }
}
