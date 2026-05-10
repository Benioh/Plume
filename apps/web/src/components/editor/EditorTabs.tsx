import { useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { useActiveConversation } from "../../stores/aiStore";
import { useEditorStore } from "../../stores/editorStore";
import { ContextMenu, type ContextMenuItem } from "../ui";
import { FileIcon } from "../sidebar/FileIcon";
import { cn } from "../../lib/cn";

export function EditorTabs() {
  const openTabs = useEditorStore((s) => s.openTabs);
  const currentFile = useEditorStore((s) => s.currentFile);
  const dirty = useEditorStore((s) => s.dirty);
  const diff = useActiveConversation()?.diff;
  const diffPaths = useMemo(() => new Set(diff?.files.map((f) => f.path) ?? []), [diff]);
  const stripRef = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; path: string } | null>(null);

  if (openTabs.length === 0) {
    return <div className="editor-tabs" aria-hidden />;
  }

  const onWheel: React.WheelEventHandler<HTMLDivElement> = (e) => {
    if (Math.abs(e.deltaX) > 0) return;
    if (stripRef.current) {
      stripRef.current.scrollLeft += e.deltaY;
      e.preventDefault();
    }
  };

  const closeTab = (path: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    void useEditorStore.getState().closeTab(path);
  };

  const buildMenu = (path: string): ContextMenuItem[] => [
    { label: "Close", shortcut: "⌘W", onSelect: () => void useEditorStore.getState().closeTab(path) },
    {
      label: "Close others",
      onSelect: () => useEditorStore.getState().closeOtherTabs(path),
      disabled: openTabs.length <= 1
    },
    { label: "Close all", onSelect: () => useEditorStore.getState().closeAllTabs() }
  ];

  return (
    <>
      <div className="editor-tabs" role="tablist" ref={stripRef} onWheel={onWheel}>
        {openTabs.map((path) => {
          const name = path.split("/").pop() ?? path;
          const isActive = currentFile === path;
          const isDirty = isActive && dirty;
          return (
            <button
              key={path}
              role="tab"
              aria-selected={isActive}
              type="button"
              className={cn("editor-tab", isActive && "is-active", isDirty && "is-dirty")}
              title={path}
              onClick={() => void useEditorStore.getState().openFile(path)}
              onAuxClick={(e) => {
                if (e.button === 1) closeTab(path, e);
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                setMenu({ x: e.clientX, y: e.clientY, path });
              }}
            >
              <span className="tree-icon" style={{ width: 14, height: 14, marginRight: 0 }}>
                <FileIcon name={name} kind="file" />
              </span>
              <span className="editor-tab-name">{name}</span>
              {diffPaths.has(path) && (
                <span className="editor-tab-diff-dot" title="Pending agent changes" aria-hidden />
              )}
              <span
                className="editor-tab-close"
                onClick={(e) => closeTab(path, e)}
                role="button"
                aria-label="Close tab"
              >
                <X size={11} />
              </span>
            </button>
          );
        })}
      </div>
      {menu && <ContextMenu x={menu.x} y={menu.y} items={buildMenu(menu.path)} onClose={() => setMenu(null)} />}
    </>
  );
}
