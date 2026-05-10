import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const DATA_DIR = process.env.PLUME_DATA_DIR || path.join(os.homedir(), ".plume");
const REGISTRY_FILE = path.join(DATA_DIR, "registry.json");

export type RegistryEntry = {
  rootPath: string;
  lastOpenedAt: string;
};

type RegistryFile = {
  entries?: RegistryEntry[];
};

export class ProjectRegistry {
  private entries: RegistryEntry[] = [];
  private loaded = false;

  async load(): Promise<RegistryEntry[]> {
    try {
      const text = await fs.readFile(REGISTRY_FILE, "utf8");
      const parsed = JSON.parse(text) as RegistryFile;
      this.entries = Array.isArray(parsed.entries) ? parsed.entries.filter((e) => typeof e?.rootPath === "string") : [];
    } catch {
      this.entries = [];
    }
    this.loaded = true;
    return [...this.entries];
  }

  list(): RegistryEntry[] {
    return [...this.entries];
  }

  async touch(rootPath: string, lastOpenedAt = new Date().toISOString()): Promise<void> {
    if (!this.loaded) await this.load();
    this.entries = this.entries.filter((entry) => entry.rootPath !== rootPath);
    this.entries.unshift({ rootPath, lastOpenedAt });
    await this.flush();
  }

  async remove(rootPath: string): Promise<void> {
    if (!this.loaded) await this.load();
    const before = this.entries.length;
    this.entries = this.entries.filter((entry) => entry.rootPath !== rootPath);
    if (this.entries.length !== before) await this.flush();
  }

  private async flush(): Promise<void> {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(REGISTRY_FILE, `${JSON.stringify({ entries: this.entries }, null, 2)}\n`);
  }
}
