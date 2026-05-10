import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { FileTreeNode } from "@plume/shared";
import { fuzzyMatch, highlightFuzzy } from "../../lib/fuzzy";
import { cn } from "../../lib/cn";
import { FileIcon } from "../sidebar/FileIcon";
import { useEditorStore } from "../../stores/editorStore";
import { useOverlayStore } from "../../stores/overlayStore";
import { useProjectStore } from "../../stores/projectStore";

function flattenFiles(nodes: FileTreeNode[]): FileTreeNode[] {
  const out: FileTreeNode[] = [];
  const stack: FileTreeNode[] = [...nodes];
  while (stack.length) {
    const node = stack.pop()!;
    if (node.kind === "file") out.push(node);
    if (node.children) stack.push(...node.children);
  }
  return out;
}

export function QuickOpen() {
  const open = useOverlayStore((s) => s.current?.kind === "quick-open");
  const close = useOverlayStore((s) => s.close);
  const tree = useProjectStore((s) => s.tree);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActive(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  const files = useMemo(() => flattenFiles(tree), [tree]);

  const matches = useMemo(() => {
    if (!query) {
      return files.slice(0, 100).map((f) => ({ file: f, indices: [] as number[], score: 0 }));
    }
    return files
      .map((f) => {
        const m = fuzzyMatch(query, f.path);
        return m ? { file: f, indices: m.matched, score: m.score } : null;
      })
      .filter((x): x is { file: FileTreeNode; indices: number[]; score: number } => !!x)
      .sort((a, b) => b.score - a.score)
      .slice(0, 100);
  }, [files, query]);

  useEffect(() => {
    if (active >= matches.length) setActive(0);
  }, [matches, active]);

  if (!open) return null;

  const choose = (path: string) => {
    close();
    void useEditorStore.getState().openFile(path);
  };

  return createPortal(
    <div className="palette-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div
        className="palette"
        role="dialog"
        aria-modal="true"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            close();
          }
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setActive((i) => Math.min(matches.length - 1, i + 1));
          }
          if (event.key === "ArrowUp") {
            event.preventDefault();
            setActive((i) => Math.max(0, i - 1));
          }
          if (event.key === "Enter") {
            event.preventDefault();
            const sel = matches[active];
            if (sel) choose(sel.file.path);
          }
        }}
      >
        <input
          ref={inputRef}
          className="palette-input"
          placeholder="Open file…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="palette-list" role="listbox">
          {matches.length === 0 ? (
            <div className="palette-empty">No matching files.</div>
          ) : (
            matches.map(({ file, indices }, idx) => (
              <div
                key={file.path}
                role="option"
                aria-selected={idx === active}
                className={cn("palette-item", idx === active && "is-active")}
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(file.path);
                }}
                onMouseEnter={() => setActive(idx)}
              >
                <span className="palette-item__icon">
                  <FileIcon name={file.name} kind="file" />
                </span>
                <span className="palette-item__label" title={file.path}>
                  {highlightFuzzy(file.path, indices).map((part, i) => (
                    <span key={i} style={{ color: part.matched ? "var(--color-accent)" : undefined, fontWeight: part.matched ? 600 : undefined }}>
                      {part.text}
                    </span>
                  ))}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
