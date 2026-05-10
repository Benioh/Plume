import { X } from "lucide-react";
import { CompileLog } from "../compile/CompileLog";
import { DiagnosticList } from "../compile/DiagnosticList";
import { AgentLogStream } from "../ai/AgentLogStream";
import { IconButton } from "../ui";
import { cn } from "../../lib/cn";
import { useEditorStore } from "../../stores/editorStore";
import { useUiStore, type DrawerTab } from "../../stores/uiStore";

const TABS: Array<{ id: DrawerTab; label: string; getCount?: () => number }> = [
  { id: "compile", label: "Compile log" },
  { id: "diagnostics", label: "Problems" },
  { id: "agent", label: "Agent log" }
];

export function BottomDrawer() {
  const tab = useUiStore((s) => s.drawerTab);
  const setTab = useUiStore((s) => s.setDrawerTab);
  const setOpen = useUiStore((s) => s.setDrawerOpen);
  const diagnostics = useEditorStore((s) => s.diagnostics);

  const counts: Record<DrawerTab, number> = {
    compile: 0,
    diagnostics: diagnostics.length,
    agent: 0
  };

  return (
    <aside className="bottom-drawer" role="region" aria-label="Bottom drawer">
      <div className="drawer-tabs">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={cn("drawer-tab", t.id === tab && "is-active")}
            onClick={() => setTab(t.id)}
          >
            {t.label}
            {counts[t.id] > 0 && <span className="pill" style={{ marginLeft: 4 }}>{counts[t.id]}</span>}
          </button>
        ))}
        <span style={{ flex: 1 }} />
        <IconButton
          icon={<X size={14} />}
          label="Close drawer"
          onClick={() => setOpen(false)}
          size="sm"
          hideTooltip
        />
      </div>
      <div className="drawer-content">
        {tab === "compile" && <CompileLog />}
        {tab === "diagnostics" && <DiagnosticList />}
        {tab === "agent" && <AgentLogStream />}
      </div>
    </aside>
  );
}
