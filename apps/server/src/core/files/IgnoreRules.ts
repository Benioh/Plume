import path from "node:path";
import { SUPPORTED_ASSET_EXTENSIONS, SUPPORTED_TEXT_EXTENSIONS } from "@plume/shared";
import { isIgnoredProjectPath, isSensitiveFile } from "../security";

const BUILD_OUTPUT_SUFFIXES = [
  ".aux",
  ".bbl",
  ".bcf",
  ".blg",
  ".brf",
  ".dvi",
  ".fls",
  ".fdb_latexmk",
  ".idx",
  ".ilg",
  ".ind",
  ".lof",
  ".log",
  ".lot",
  ".nav",
  ".out",
  ".run.xml",
  ".snm",
  ".synctex",
  ".synctex.gz",
  ".toc",
  ".vrb",
  ".xdv"
];

export function isBuildOutputPath(relativePath: string): boolean {
  const base = path.basename(relativePath.replace(/\\/g, "/")).toLowerCase();
  return BUILD_OUTPUT_SUFFIXES.some((suffix) => base.endsWith(suffix));
}

export function shouldIgnoreForFileTree(relativePath: string): boolean {
  const normalized = relativePath.replace(/\\/g, "/");
  return isIgnoredProjectPath(normalized) || isBuildOutputPath(normalized);
}

export function shouldIgnoreForAgent(relativePath: string): boolean {
  const normalized = relativePath.replace(/\\/g, "/");
  if (isIgnoredProjectPath(normalized) || isSensitiveFile(normalized)) {
    return true;
  }
  return isBuildOutputPath(normalized);
}

export function isSupportedTextFile(relativePath: string): boolean {
  const ext = path.extname(relativePath).toLowerCase();
  return (SUPPORTED_TEXT_EXTENSIONS as readonly string[]).includes(ext);
}

export function isSupportedAssetFile(relativePath: string): boolean {
  const ext = path.extname(relativePath).toLowerCase();
  return (SUPPORTED_ASSET_EXTENSIONS as readonly string[]).includes(ext);
}
