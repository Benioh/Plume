import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execa } from "execa";
import type { RuntimeDetectionItem, RuntimeDetectionResult } from "@plume/shared";
import { ProjectManager } from "../project/ProjectManager";

export class RuntimeDetector {
  constructor(private projects: ProjectManager) {}

  async detect(projectId?: string): Promise<RuntimeDetectionResult> {
    const projectRoot = projectId ? this.projects.get(projectId).rootPath : undefined;
    const [codex, claude] = await Promise.all([this.detectCodex(projectRoot), this.detectClaude(projectRoot)]);
    return {
      codex,
      claude,
      fallbackApi: {
        available: true,
        configured: false,
        displayName: "Fallback API"
      }
    };
  }

  private async detectCodex(projectRoot?: string): Promise<RuntimeDetectionItem> {
    const binaryPath = await findBinary("codex");
    const helpProbeOk = binaryPath ? await probeHelp(binaryPath) : false;
    return {
      available: !!binaryPath,
      binaryPath,
      displayName: "Codex",
      userConfigFound: await exists(path.join(os.homedir(), ".codex", "config.toml")),
      projectConfigFound: projectRoot ? await exists(path.join(projectRoot, ".codex", "config.toml")) : false,
      helpProbeOk
    };
  }

  private async detectClaude(projectRoot?: string): Promise<RuntimeDetectionItem> {
    const binaryPath = await findBinary("claude");
    const helpProbeOk = binaryPath ? await probeHelp(binaryPath) : false;
    return {
      available: !!binaryPath,
      binaryPath,
      displayName: "Claude Code",
      userConfigFound: await exists(path.join(os.homedir(), ".claude", "settings.json")),
      projectConfigFound: projectRoot ? await exists(path.join(projectRoot, ".claude", "settings.json")) : false,
      projectLocalConfigFound: projectRoot ? await exists(path.join(projectRoot, ".claude", "settings.local.json")) : false,
      skillsFound: await exists(path.join(os.homedir(), ".claude", "skills")),
      agentsFound: await exists(path.join(os.homedir(), ".claude", "agents")),
      helpProbeOk
    };
  }
}

async function findBinary(name: string): Promise<string | undefined> {
  const command = process.platform === "win32" ? "where" : "which";
  const result = await execa(command, [name], { reject: false });
  return result.exitCode === 0 ? result.stdout.split(/\r?\n/)[0] : undefined;
}

async function probeHelp(binaryPath: string): Promise<boolean> {
  const result = await execa(binaryPath, ["--help"], { reject: false, timeout: 5000 });
  return result.exitCode === 0 || result.stdout.length > 0 || result.stderr.length > 0;
}

async function exists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}
