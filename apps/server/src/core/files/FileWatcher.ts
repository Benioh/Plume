import chokidar, { type FSWatcher } from "chokidar";
import type { WsHub } from "../../http/ws/wsServer";
import { logger } from "../../logger";
import { shouldIgnoreForFileTree } from "./IgnoreRules";

export class FileWatcherRegistry {
  private watchers = new Map<string, FSWatcher>();

  watch(projectId: string, rootPath: string, ws: WsHub): void {
    if (this.watchers.has(projectId)) {
      return;
    }
    const watcher = chokidar.watch(rootPath, {
      ignoreInitial: true,
      usePolling: process.env.PLUME_WATCH_POLLING !== "0",
      interval: 1000,
      binaryInterval: 3000,
      ignored: (filePath) => {
        const rel = filePath.startsWith(rootPath) ? filePath.slice(rootPath.length + 1) : filePath;
        return shouldIgnoreForFileTree(rel);
      }
    });
    watcher
      .on("add", (filePath) => ws.broadcast({ type: "file:created", projectId, path: filePath.slice(rootPath.length + 1) }))
      .on("change", (filePath) => ws.broadcast({ type: "file:changed", projectId, path: filePath.slice(rootPath.length + 1), source: "external" }))
      .on("unlink", (filePath) => ws.broadcast({ type: "file:deleted", projectId, path: filePath.slice(rootPath.length + 1) }))
      .on("error", (error) => {
        logger.warn("file watcher disabled", { projectId, rootPath, error: error instanceof Error ? error.message : String(error) });
        void watcher.close().finally(() => this.watchers.delete(projectId));
      });
    this.watchers.set(projectId, watcher);
  }

  async close(projectId: string): Promise<void> {
    const watcher = this.watchers.get(projectId);
    if (watcher) {
      await watcher.close();
      this.watchers.delete(projectId);
    }
  }
}
