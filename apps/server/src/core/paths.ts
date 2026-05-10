import path from "node:path";
import { fileURLToPath } from "node:url";

export const serverRoot = path.dirname(fileURLToPath(import.meta.url));
export const repoRoot = path.resolve(serverRoot, "../../../..");

export function toPosixPath(value: string): string {
  return value.split(path.sep).join("/");
}

export function displayPathOnly(absolutePath: string): string {
  const base = path.basename(absolutePath);
  const parent = path.basename(path.dirname(absolutePath));
  return parent ? `${parent}/${base}` : base;
}

export function normalizeProjectRelativePath(input: string): string {
  return input.replace(/\\/g, "/").replace(/^\/+/, "");
}
