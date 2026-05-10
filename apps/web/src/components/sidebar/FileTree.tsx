import {
  ChevronDown,
  ChevronRight,
  FilePlus,
  FolderPlus,
  RefreshCw,
  Upload
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { FileTreeNode } from "@plume/shared";
import { ContextMenu, EmptyState, IconButton, type ContextMenuItem } from "../ui";
import { FileIcon } from "./FileIcon";
import { useActiveConversation } from "../../stores/aiStore";
import { useEditorStore } from "../../stores/editorStore";
import { useOverlayStore } from "../../stores/overlayStore";
import { useProjectStore } from "../../stores/projectStore";
import { cn } from "../../lib/cn";
import { isAssetFile, isTextFile } from "../../lib/files";

const ROW_HEIGHT = 24;
const VIRT_BUFFER = 6;
const VIRT_THRESHOLD = 200;

type FlatRow = { node: FileTreeNode; depth: number; expanded: boolean };

function flattenTree(nodes: FileTreeNode[], expanded: Set<string>, depth = 0, out: FlatRow[] = []): FlatRow[] {
  for (const node of nodes) {
    const isExpanded = node.kind === "directory" && expanded.has(node.path);
    out.push({ node, depth, expanded: isExpanded });
    if (isExpanded && node.children) {
      flattenTree(node.children, expanded, depth + 1, out);
    }
  }
  return out;
}

export function FileTree() {
  const project = useProjectStore((s) => s.project);
  const tree = useProjectStore((s) => s.tree);
  const refreshTree = useProjectStore((s) => s.refreshTree);
  const overlay = useOverlayStore((s) => s.open);
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(() => new Set());
  const [menu, setMenu] = useState<{ x: number; y: number; node: FileTreeNode } | null>(null);

  useEffect(() => {
    setExpandedFolders(new Set());
  }, [project?.id]);

  const flat = useMemo(() => flattenTree(tree, expandedFolders), [tree, expandedFolders]);

  if (!project) {
    return (
      <div className="sidebar">
        <header className="sidebar-header">Files</header>
        <div className="sidebar-body">
          <EmptyState title="No project open" description="Open or create a project to see its files." />
        </div>
      </div>
    );
  }

  const toggleFolder = (folderPath: string) => {
    setExpandedFolders((current) => {
      const next = new Set(current);
      if (next.has(folderPath)) next.delete(folderPath);
      else next.add(folderPath);
      return next;
    });
  };

  const buildMenu = (node: FileTreeNode): ContextMenuItem[] => {
    const items: ContextMenuItem[] = [];
    if (node.kind === "file") {
      if (isAssetFile(node.path)) {
        items.push({
          label: "Preview",
          onSelect: () => overlay({ kind: "asset-preview", path: node.path }),
          disabled: !node.supported
        });
      }
      items.push({
        label: "Open",
        onSelect: () => useEditorStore.getState().openFile(node.path),
        disabled: !node.supported || !isTextFile(node.path)
      });
    }
    items.push({
      label: "Upload images here",
      onSelect: () => overlay({ kind: "upload-asset", defaultDir: parentDir(node).replace(/\/$/, "") })
    });
    items.push({
      label: "New file",
      onSelect: () => overlay({ kind: "new-file", defaultPath: parentDir(node) + "new-file.tex" })
    });
    items.push({
      label: "New folder",
      onSelect: () => overlay({ kind: "new-folder", defaultPath: parentDir(node) + "new-folder" })
    });
    items.push({ type: "separator" });
    items.push({ label: "Rename…", onSelect: () => overlay({ kind: "rename", oldPath: node.path }) });
    items.push({
      label: "Delete",
      destructive: true,
      onSelect: () => overlay({ kind: "confirm-delete", path: node.path })
    });
    return items;
  };

  return (
    <div className="sidebar">
      <header className="sidebar-header">
        <span>Files</span>
        <div className="sidebar-actions">
          <IconButton icon={<FilePlus size={13} />} label="New file" size="sm" onClick={() => overlay({ kind: "new-file" })} />
          <IconButton icon={<FolderPlus size={13} />} label="New folder" size="sm" onClick={() => overlay({ kind: "new-folder" })} />
          <IconButton icon={<Upload size={13} />} label="Upload images" size="sm" onClick={() => overlay({ kind: "upload-asset" })} />
          <IconButton icon={<RefreshCw size={13} />} label="Refresh" size="sm" onClick={() => void refreshTree()} />
        </div>
      </header>
      {flat.length > VIRT_THRESHOLD ? (
        <VirtualTree
          flat={flat}
          toggleFolder={toggleFolder}
          onContextMenu={(e, n) => setMenu({ x: e.clientX, y: e.clientY, node: n })}
        />
      ) : (
        <div className="sidebar-body">
          <div className="tree" role="tree" aria-label="Project files">
            {flat.map(({ node, depth, expanded }) => (
              <TreeRow
                key={node.path}
                node={node}
                depth={depth}
                expanded={expanded}
                toggleFolder={toggleFolder}
                onContextMenu={(e) => setMenu({ x: e.clientX, y: e.clientY, node })}
              />
            ))}
          </div>
        </div>
      )}
      {menu && <ContextMenu x={menu.x} y={menu.y} items={buildMenu(menu.node)} onClose={() => setMenu(null)} />}
    </div>
  );
}

function VirtualTree({
  flat,
  toggleFolder,
  onContextMenu
}: {
  flat: FlatRow[];
  toggleFolder: (folderPath: string) => void;
  onContextMenu: (event: React.MouseEvent, node: FileTreeNode) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportH, setViewportH] = useState(0);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    const onScroll = () => setScrollTop(node.scrollTop);
    const onResize = () => setViewportH(node.clientHeight);
    node.addEventListener("scroll", onScroll, { passive: true });
    onResize();
    const ro = new ResizeObserver(onResize);
    ro.observe(node);
    return () => {
      node.removeEventListener("scroll", onScroll);
      ro.disconnect();
    };
  }, []);

  const start = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - VIRT_BUFFER);
  const end = Math.min(flat.length, Math.ceil((scrollTop + viewportH) / ROW_HEIGHT) + VIRT_BUFFER);
  const visible = flat.slice(start, end);

  return (
    <div className="sidebar-body" ref={containerRef}>
      <div className="tree" role="tree" aria-label="Project files" style={{ height: flat.length * ROW_HEIGHT, position: "relative" }}>
        <div style={{ position: "absolute", left: 0, right: 0, transform: `translateY(${start * ROW_HEIGHT}px)` }}>
          {visible.map(({ node, depth, expanded }) => (
            <TreeRow
              key={node.path}
              node={node}
              depth={depth}
              expanded={expanded}
              toggleFolder={toggleFolder}
              onContextMenu={(e) => onContextMenu(e, node)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function parentDir(node: FileTreeNode): string {
  if (node.kind === "directory") return node.path.endsWith("/") ? node.path : `${node.path}/`;
  const parts = node.path.split("/");
  parts.pop();
  return parts.length ? `${parts.join("/")}/` : "";
}

function TreeRow({
  node,
  depth,
  expanded,
  toggleFolder,
  onContextMenu
}: {
  node: FileTreeNode;
  depth: number;
  expanded: boolean;
  toggleFolder: (folderPath: string) => void;
  onContextMenu: (event: React.MouseEvent) => void;
}) {
  const currentFile = useEditorStore((s) => s.currentFile);
  const diff = useActiveConversation()?.diff;
  const openFile = useEditorStore((s) => s.openFile);
  const overlay = useOverlayStore((s) => s.open);
  const isFile = node.kind === "file";
  const aiStatus = diff?.files.find((file) => file.path === node.path)?.status ?? node.aiStatus;
  const isActive = currentFile === node.path;
  const isDisabled = isFile && (!node.supported || (!isTextFile(node.path) && !isAssetFile(node.path)));

  const onClick = () => {
    if (isDisabled) return;
    if (isFile && isTextFile(node.path)) void openFile(node.path);
    else if (isFile && isAssetFile(node.path)) overlay({ kind: "asset-preview", path: node.path });
    else toggleFolder(node.path);
  };

  return (
    <div
      role="treeitem"
      aria-selected={isActive}
      aria-expanded={isFile ? undefined : expanded}
      tabIndex={isDisabled ? -1 : 0}
      onClick={onClick}
      onContextMenu={(e) => {
        e.preventDefault();
        onContextMenu(e);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
      className={cn("tree-row", isActive && "is-active", isDisabled && "is-disabled")}
      style={{ paddingLeft: 8 + depth * 12, height: ROW_HEIGHT }}
      title={node.path}
    >
      {!isFile ? (
        <span className="tree-chevron">{expanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}</span>
      ) : (
        <span className="tree-chevron" />
      )}
      <span className="tree-icon">
        <FileIcon name={node.name} kind={node.kind} expanded={expanded} />
      </span>
      <span className="tree-name">{node.name}</span>
      {aiStatus && <span className={cn("tree-status-dot", `tree-status-dot--${aiStatus}`)} title={`AI: ${aiStatus}`} />}
    </div>
  );
}
