import { useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import { createPortal } from "react-dom";
import {
  Bot,
  Compass,
  FilePlus,
  FolderPlus,
  ListTree,
  PanelLeft,
  PanelRight,
  Play,
  Save,
  Search,
  Settings,
  Sparkles,
  Upload,
  X
} from "lucide-react";
import { fuzzyMatch, highlightFuzzy } from "../../lib/fuzzy";
import { cn } from "../../lib/cn";
import { useAiStore } from "../../stores/aiStore";
import { useCompileStore } from "../../stores/compileStore";
import { useEditorStore } from "../../stores/editorStore";
import { useOverlayStore } from "../../stores/overlayStore";
import { useUiStore } from "../../stores/uiStore";

type Command = {
  id: string;
  label: string;
  group: "File" | "Edit" | "View" | "Compile" | "AI" | "Help";
  shortcut?: string;
  icon?: ReactElement;
  run(): void;
};

function buildCommands(): Command[] {
  return [
    { id: "save", label: "Save current file", group: "File", icon: <Save size={14} />, shortcut: "⌘S", run: () => void useEditorStore.getState().save() },
    { id: "open", label: "Open file…", group: "File", icon: <Search size={14} />, shortcut: "⌘P", run: () => useOverlayStore.getState().open({ kind: "quick-open" }) },
    { id: "newFile", label: "New file…", group: "File", icon: <FilePlus size={14} />, run: () => useOverlayStore.getState().open({ kind: "new-file" }) },
    { id: "newFolder", label: "New folder…", group: "File", icon: <FolderPlus size={14} />, run: () => useOverlayStore.getState().open({ kind: "new-folder" }) },
    { id: "settings", label: "Project settings", group: "File", icon: <Settings size={14} />, run: () => useOverlayStore.getState().open({ kind: "project-settings" }) },
    { id: "createProject", label: "Create new project", group: "File", icon: <FilePlus size={14} />, run: () => useOverlayStore.getState().open({ kind: "create-project" }) },
    { id: "openPath", label: "Open server path", group: "File", icon: <Compass size={14} />, run: () => useOverlayStore.getState().open({ kind: "open-path" }) },
    { id: "importZip", label: "Import ZIP archive", group: "File", run: () => useOverlayStore.getState().open({ kind: "import-zip" }) },
    { id: "uploadImages", label: "Upload images", group: "File", icon: <Upload size={14} />, run: () => useOverlayStore.getState().open({ kind: "upload-asset" }) },

    { id: "search", label: "Search in project", group: "View", icon: <Search size={14} />, shortcut: "⌘⇧F", run: () => useUiStore.getState().setView("search") },
    { id: "files", label: "Show files panel", group: "View", icon: <PanelLeft size={14} />, shortcut: "⌘B", run: () => useUiStore.getState().setView("files") },
    { id: "outline", label: "Show outline", group: "View", icon: <ListTree size={14} />, shortcut: "⌘⇧O", run: () => useUiStore.getState().setView("outline") },
    { id: "togglePdf", label: "Toggle PDF preview", group: "View", icon: <PanelRight size={14} />, shortcut: "⌘⌥P", run: () => useUiStore.getState().togglePdf() },
    { id: "toggleAi", label: "Toggle AI panel", group: "View", icon: <Bot size={14} />, shortcut: "⌘⌥A", run: () => useAiStore.getState().setOpen(!useAiStore.getState().open) },
    { id: "drawer", label: "Toggle bottom drawer", group: "View", shortcut: "⌘J", run: () => useUiStore.getState().toggleDrawer() },

    { id: "compile", label: "Recompile", group: "Compile", icon: <Play size={14} />, shortcut: "⌘↵", run: () => void useCompileStore.getState().compile("manual") },
    { id: "cancelCompile", label: "Cancel compile", group: "Compile", run: () => void useCompileStore.getState().cancel() },
    { id: "autoCompile", label: "Toggle auto-compile", group: "Compile", run: () => useCompileStore.getState().toggleAutoCompile() },

    { id: "aiOpen", label: "Open AI assistant", group: "AI", icon: <Sparkles size={14} />, run: () => useAiStore.getState().setOpen(true) },
    { id: "aiPolish", label: "AI: Polish selected text", group: "AI", run: () => { useAiStore.getState().setOpen(true); /* user can hit send */ } },
    { id: "aiClose", label: "Close AI assistant", group: "AI", run: () => useAiStore.getState().setOpen(false) }
  ];
}

export function CommandPalette() {
  const open = useOverlayStore((s) => s.current?.kind === "command-palette");
  const close = useOverlayStore((s) => s.close);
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

  const commands = useMemo(buildCommands, []);

  const matches = useMemo(() => {
    if (!query) return commands.map((c) => ({ command: c, indices: [] as number[] }));
    return commands
      .map((c) => {
        const m = fuzzyMatch(query, c.label);
        return m ? { command: c, indices: m.matched, score: m.score } : null;
      })
      .filter((x): x is { command: Command; indices: number[]; score: number } => !!x)
      .sort((a, b) => b.score - a.score);
  }, [query, commands]);

  useEffect(() => {
    if (active >= matches.length) setActive(0);
  }, [matches, active]);

  if (!open) return null;

  const grouped = new Map<Command["group"], typeof matches>();
  for (const m of matches) {
    if (!grouped.has(m.command.group)) grouped.set(m.command.group, []);
    grouped.get(m.command.group)!.push(m);
  }

  let runningIndex = 0;

  const runCommand = (cmd: Command) => {
    close();
    cmd.run();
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
            if (sel) runCommand(sel.command);
          }
        }}
      >
        <input
          ref={inputRef}
          className="palette-input"
          placeholder="Run a command…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="palette-list" role="listbox">
          {matches.length === 0 ? (
            <div className="palette-empty">No matching commands.</div>
          ) : (
            Array.from(grouped.entries()).map(([group, rows]) => (
              <div key={group}>
                <div className="palette-group">{group}</div>
                {rows.map(({ command, indices }) => {
                  const idx = runningIndex++;
                  return (
                    <div
                      key={command.id}
                      role="option"
                      aria-selected={idx === active}
                      className={cn("palette-item", idx === active && "is-active")}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        runCommand(command);
                      }}
                      onMouseEnter={() => setActive(idx)}
                    >
                      <span className="palette-item__icon">{command.icon ?? <X size={0} />}</span>
                      <span className="palette-item__label">
                        {highlightFuzzy(command.label, indices).map((part, i) => (
                          <span key={i} style={{ color: part.matched ? "var(--color-accent)" : undefined, fontWeight: part.matched ? 600 : undefined }}>
                            {part.text}
                          </span>
                        ))}
                      </span>
                      {command.shortcut && <span className="palette-item__hint kbd">{command.shortcut}</span>}
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
