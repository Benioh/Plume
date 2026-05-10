import fs from "node:fs/promises";
import path from "node:path";

const SENSITIVE_FILE_PATTERNS = [
  /^\.env(?:\..*)?$/i,
  /\.pem$/i,
  /\.key$/i,
  /^id_rsa$/i,
  /^id_ed25519$/i,
  /^secrets\./i,
  /^credentials\./i
];

export function isSensitiveFile(filePath: string): boolean {
  const base = path.basename(filePath);
  return SENSITIVE_FILE_PATTERNS.some((pattern) => pattern.test(base));
}

export function assertRelativeProjectPath(relativePath: string): string {
  const normalized = relativePath.replace(/\\/g, "/");
  if (!normalized || normalized === ".") {
    return "";
  }
  if (path.isAbsolute(normalized) || /^[a-zA-Z]:\//.test(normalized)) {
    throw new Error("Absolute paths are not allowed inside project file APIs");
  }
  const parts = normalized.split("/").filter(Boolean);
  if (parts.some((part) => part === "..")) {
    throw new Error("Path escapes project root");
  }
  return parts.join("/");
}

export function isSubpath(root: string, target: string): boolean {
  const relative = path.relative(root, target);
  return relative === "" || (!!relative && !relative.startsWith("..") && !path.isAbsolute(relative));
}

export async function resolveExistingInside(root: string, relativePath: string): Promise<string> {
  const safe = assertRelativeProjectPath(relativePath);
  const realRoot = await fs.realpath(root);
  const realTarget = await fs.realpath(path.join(realRoot, safe));
  if (!isSubpath(realRoot, realTarget)) {
    throw new Error("Path escapes project root");
  }
  return realTarget;
}

export async function resolveNewInside(root: string, relativePath: string): Promise<string> {
  const safe = assertRelativeProjectPath(relativePath);
  const realRoot = await fs.realpath(root);
  const target = path.join(realRoot, safe);
  const parent = path.dirname(target);
  const realParent = await fs.realpath(parent);
  if (!isSubpath(realRoot, realParent)) {
    throw new Error("Path escapes project root");
  }
  if (!isSubpath(realRoot, target)) {
    throw new Error("Path escapes project root");
  }
  return target;
}

export async function resolveWritableInside(root: string, relativePath: string): Promise<string> {
  const safe = assertRelativeProjectPath(relativePath);
  const realRoot = await fs.realpath(root);
  const target = path.join(realRoot, safe);
  if (!isSubpath(realRoot, target)) {
    throw new Error("Path escapes project root");
  }

  const parentRel = path.dirname(safe);
  if (parentRel === ".") {
    return target;
  }

  const parts = parentRel.split(/[\\/]+/).filter(Boolean);
  let existing = realRoot;
  for (const part of parts) {
    const candidate = path.join(existing, part);
    try {
      const stat = await fs.lstat(candidate);
      if (stat.isSymbolicLink()) {
        const realCandidate = await fs.realpath(candidate);
        if (!isSubpath(realRoot, realCandidate)) {
          throw new Error("Path escapes project root");
        }
        existing = realCandidate;
      } else if (stat.isDirectory()) {
        existing = candidate;
      } else {
        throw new Error("Parent path is not a directory");
      }
    } catch (error) {
      if (error instanceof Error && "code" in error && error.code === "ENOENT") {
        break;
      }
      throw error;
    }
  }
  return target;
}

export function ensureNoZipSlip(entryName: string): string {
  const normalized = entryName.replace(/\\/g, "/");
  if (!normalized || normalized.startsWith("/") || path.isAbsolute(normalized) || /^[a-zA-Z]:\//.test(normalized)) {
    throw new Error(`Unsafe zip entry: ${entryName}`);
  }
  const parts = normalized.split("/").filter(Boolean);
  if (parts.some((part) => part === "..")) {
    throw new Error(`Unsafe zip entry: ${entryName}`);
  }
  return parts.join("/");
}

export function isIgnoredProjectPath(relativePath: string): boolean {
  const normalized = relativePath.replace(/\\/g, "/");
  return (
    normalized === ".git" ||
    normalized.startsWith(".git/") ||
    normalized === "node_modules" ||
    normalized.startsWith("node_modules/") ||
    normalized === ".plume" ||
    normalized.startsWith(".plume/")
  );
}
