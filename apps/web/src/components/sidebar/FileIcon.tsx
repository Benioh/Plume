import { BookOpen, Box, FileCode, FileText, FileType, Folder, FolderOpen, Hash, Image } from "lucide-react";
import type { ReactNode } from "react";

export function FileIcon({ name, kind, expanded }: { name: string; kind: "file" | "directory"; expanded?: boolean }): ReactNode {
  if (kind === "directory") {
    return expanded ? <FolderOpen size={14} /> : <Folder size={14} />;
  }
  const lower = name.toLowerCase();
  if (lower.endsWith(".tex")) return <FileText size={14} color="var(--color-accent)" />;
  if (lower.endsWith(".bib")) return <BookOpen size={14} />;
  if (lower.endsWith(".pdf")) return <FileType size={14} />;
  if (/\.(png|jpe?g|gif|svg|eps)$/.test(lower)) return <Image size={14} />;
  if (/\.(cls|sty)$/.test(lower)) return <Box size={14} />;
  if (lower.endsWith(".md")) return <Hash size={14} />;
  if (/\.(json|toml|yaml|yml|ini|cfg)$/.test(lower)) return <FileCode size={14} />;
  return <FileText size={14} />;
}
