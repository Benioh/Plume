import { useEffect, useRef, useState } from "react";
import {
  Bot,
  ChevronDown,
  FileText,
  PanelRight,
  PanelRightClose,
  Play,
  Save,
  Settings,
  Square
} from "lucide-react";
import { Button, IconButton } from "../ui";
import logoUrl from "../../assets/plume-logo.png";
import { useAiStore } from "../../stores/aiStore";
import { useCompileStore } from "../../stores/compileStore";
import { useEditorStore } from "../../stores/editorStore";
import { useOverlayStore } from "../../stores/overlayStore";
import { useProjectStore } from "../../stores/projectStore";
import { useUiStore } from "../../stores/uiStore";

export function TopBar() {
  const project = useProjectStore((s) => s.project);
  const dirty = useEditorStore((s) => s.dirty);
  const save = useEditorStore((s) => s.save);
  const compile = useCompileStore((s) => s.compile);
  const cancelCompile = useCompileStore((s) => s.cancel);
  const compiling = useCompileStore((s) => s.compiling);
  const latest = useCompileStore((s) => s.latest);
  const aiOpen = useAiStore((s) => s.open);
  const setAiOpen = useAiStore((s) => s.setOpen);
  const pdfCollapsed = useUiStore((s) => s.pdfCollapsed);
  const togglePdf = useUiStore((s) => s.togglePdf);
  const openOverlay = useOverlayStore((s) => s.open);

  const [menu, setMenu] = useState<null | "file" | "view">(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const onDoc = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenu(null);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [menu]);

  const statusVariant: "success" | "danger" | "warning" | undefined =
    latest?.status === "success"
      ? "success"
      : latest?.status === "failed"
        ? "danger"
        : latest?.status === "compiling" || latest?.status === "queued"
          ? "warning"
          : undefined;

  return (
    <header className="topbar">
      <button type="button" className="topbar-brand" onClick={() => openOverlay({ kind: "project-picker" })}>
        <span className="topbar-brand-mark"><img src={logoUrl} alt="" /></span>
        <span>Plume</span>
      </button>

      <div className="topbar-center" ref={menuRef}>
        <div className="topbar-menus">
          <Menu
            label="File"
            open={menu === "file"}
            onToggle={() => setMenu(menu === "file" ? null : "file")}
            items={[
              { label: "Projects…", onSelect: () => openOverlay({ kind: "project-picker" }) },
              { type: "sep" },
              { label: "New file…", shortcut: "", onSelect: () => openOverlay({ kind: "new-file" }) },
              { label: "New folder…", onSelect: () => openOverlay({ kind: "new-folder" }) },
              { label: "Save", shortcut: "⌘S", onSelect: () => void save() },
              { type: "sep" },
              { label: "Create project…", onSelect: () => openOverlay({ kind: "create-project" }) },
              { label: "Open server path…", onSelect: () => openOverlay({ kind: "open-path" }) },
              { label: "Import ZIP…", onSelect: () => openOverlay({ kind: "import-zip" }) },
              { label: "Upload images…", onSelect: () => openOverlay({ kind: "upload-asset" }), disabled: !project },
              { type: "sep" },
              { label: "Project settings…", onSelect: () => openOverlay({ kind: "project-settings" }), disabled: !project }
            ]}
          />
          <Menu
            label="View"
            open={menu === "view"}
            onToggle={() => setMenu(menu === "view" ? null : "view")}
            items={[
              { label: "Files", shortcut: "⌘B", onSelect: () => useUiStore.getState().setView("files") },
              { label: "Search", shortcut: "⌘⇧F", onSelect: () => useUiStore.getState().setView("search") },
              { label: "Outline", shortcut: "⌘⇧O", onSelect: () => useUiStore.getState().setView("outline") },
              { type: "sep" },
              { label: pdfCollapsed ? "Show PDF" : "Hide PDF", shortcut: "⌘⌥P", onSelect: togglePdf },
              { label: aiOpen ? "Hide AI" : "Show AI", shortcut: "⌘⌥A", onSelect: () => setAiOpen(!aiOpen) },
              { label: "Toggle drawer", shortcut: "⌘J", onSelect: () => useUiStore.getState().toggleDrawer() },
              { type: "sep" },
              { label: "Command palette…", shortcut: "⌘K", onSelect: () => openOverlay({ kind: "command-palette" }) }
            ]}
          />
        </div>
        {project && (
          <>
            <span style={{ color: "var(--color-border-strong)" }}>·</span>
            <FileText size={13} color="var(--color-text-soft)" />
            <span className="topbar-project-name" title={project.displayPath}>{project.name}</span>
            <span className="pill pill--accent">{project.compileProfile}</span>
          </>
        )}
      </div>

      <div className="topbar-actions">
        <IconButton
          icon={<Save size={15} />}
          label="Save (⌘S)"
          onClick={() => void save()}
          disabled={!dirty}
        />
        <span className="topbar-divider" />
        <Button
          variant="primary"
          size="sm"
          leftIcon={compiling ? <Square size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" />}
          onClick={() => (compiling ? void cancelCompile() : void compile("manual"))}
          disabled={!project}
        >
          {compiling ? "Stop" : "Recompile"}
        </Button>
        {statusVariant && latest?.status && (
          <span className={`pill pill--${statusVariant}`}>{labelFor(latest.status)}</span>
        )}
        <span className="topbar-divider" />
        <IconButton
          icon={pdfCollapsed ? <PanelRight size={16} /> : <PanelRightClose size={16} />}
          label={pdfCollapsed ? "Show PDF (⌘⌥P)" : "Hide PDF (⌘⌥P)"}
          onClick={togglePdf}
        />
        <IconButton
          icon={<Bot size={16} />}
          label={aiOpen ? "Hide AI (⌘⌥A)" : "Show AI (⌘⌥A)"}
          active={aiOpen}
          onClick={() => setAiOpen(!aiOpen)}
        />
        <IconButton
          icon={<Settings size={15} />}
          label="Project settings"
          onClick={() => openOverlay({ kind: "project-settings" })}
          disabled={!project}
        />
      </div>
    </header>
  );
}

type MenuItem =
  | { type: "sep" }
  | { type?: "item"; label: string; shortcut?: string; disabled?: boolean; onSelect(): void };

function Menu({
  label,
  open,
  onToggle,
  items
}: {
  label: string;
  open: boolean;
  onToggle: () => void;
  items: MenuItem[];
}) {
  return (
    <div style={{ position: "relative" }}>
      <button className="topbar-menu-btn" aria-expanded={open} onClick={onToggle}>
        {label}
        <ChevronDown size={11} style={{ marginLeft: 2, opacity: 0.6 }} />
      </button>
      {open && (
        <div
          className="context-menu"
          style={{ position: "absolute", left: 0, top: "calc(100% + 4px)" }}
          role="menu"
        >
          {items.map((item, i) =>
            item.type === "sep" ? (
              <div key={`sep-${i}`} className="context-menu-separator" />
            ) : (
              <button
                key={item.label}
                role="menuitem"
                disabled={item.disabled}
                className="context-menu-item"
                onClick={() => {
                  if (!item.disabled) {
                    item.onSelect();
                    onToggle();
                  }
                }}
              >
                <span style={{ flex: 1 }}>{item.label}</span>
                {item.shortcut && <span className="kbd">{item.shortcut}</span>}
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}

function labelFor(status: string): string {
  if (status === "success") return "Success";
  if (status === "failed") return "Failed";
  if (status === "compiling") return "Compiling";
  if (status === "queued") return "Queued";
  return status;
}
