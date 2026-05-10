import { SUPPORTED_ASSET_EXTENSIONS, SUPPORTED_TEXT_EXTENSIONS } from "@plume/shared";

const TEXT_EXTENSIONS = new Set<string>(SUPPORTED_TEXT_EXTENSIONS);
const ASSET_EXTENSIONS = new Set<string>(SUPPORTED_ASSET_EXTENSIONS);
const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".svg"]);

export function extensionOf(filePath: string): string {
  const dot = filePath.lastIndexOf(".");
  return dot === -1 ? "" : filePath.slice(dot).toLowerCase();
}

export function isTextFile(filePath: string): boolean {
  return TEXT_EXTENSIONS.has(extensionOf(filePath));
}

export function isAssetFile(filePath: string): boolean {
  return ASSET_EXTENSIONS.has(extensionOf(filePath));
}

export function isImageFile(filePath: string): boolean {
  return IMAGE_EXTENSIONS.has(extensionOf(filePath));
}

export function assetAcceptValue(): string {
  return [...SUPPORTED_ASSET_EXTENSIONS].join(",");
}
