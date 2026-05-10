export type FileKind = "file" | "directory";

export type FileTreeNode = {
  name: string;
  path: string;
  kind: FileKind;
  supported: boolean;
  aiStatus?: "added" | "modified" | "deleted";
  children?: FileTreeNode[];
};

export type ReadFileResponse = {
  path: string;
  content: string;
  mtimeMs: number;
};

export type UploadAssetResponse = {
  path: string;
  size: number;
  mtimeMs: number;
  overwritten: boolean;
};

export type SaveFileInput = {
  path: string;
  content: string;
};

export type CreateFileInput = {
  path: string;
  kind?: FileKind;
  content?: string;
};

export type RenameFileInput = {
  oldPath: string;
  newPath: string;
};

export type SearchResult = {
  path: string;
  line: number;
  preview: string;
};

export const SUPPORTED_TEXT_EXTENSIONS = [
  ".tex",
  ".bib",
  ".sty",
  ".cls",
  ".md",
  ".txt"
] as const;

export const SUPPORTED_ASSET_EXTENSIONS = [
  ".png",
  ".jpg",
  ".jpeg",
  ".svg",
  ".pdf",
  ".eps"
] as const;
