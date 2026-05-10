import { Panel, PanelGroup, PanelResizeHandle } from "react-resizable-panels";
import { TopBar } from "./TopBar";
import { ActivityBar } from "./ActivityBar";
import { SidebarView } from "./SidebarView";
import { EditorPane } from "./EditorPane";
import { PdfPane } from "./PdfPane";
import { AiPanel } from "./AiPanel";
import { StatusBar } from "./StatusBar";
import { BottomDrawer } from "./BottomDrawer";
import { Welcome } from "../welcome/Welcome";
import { useAiStore } from "../../stores/aiStore";
import { useProjectStore } from "../../stores/projectStore";
import { useUiStore } from "../../stores/uiStore";

export function AppShell() {
  const project = useProjectStore((state) => state.project);
  const aiOpen = useAiStore((state) => state.open);
  const pdfCollapsed = useUiStore((state) => state.pdfCollapsed);
  const drawerOpen = useUiStore((state) => state.drawerOpen);

  const showWorkbench = !!project;

  return (
    <div className="app-shell">
      <TopBar />
      <main
        className="workspace"
        style={{
          display: "grid",
          gridTemplateColumns: `var(--activitybar-w) minmax(0, 1fr)`,
          position: "relative"
        }}
      >
        <ActivityBar />
        <PanelGroup direction="horizontal" autoSaveId="plume.layout.h">
          <Panel id="sidebar" order={1} defaultSize={15} minSize={10} maxSize={30} collapsible collapsedSize={0}>
            <SidebarView />
          </Panel>
          <PanelResizeHandle className="panel-resize-handle" />
          <Panel id="editor" order={2} defaultSize={pdfCollapsed ? 65 : 40} minSize={20}>
            {showWorkbench ? <EditorPane /> : <Welcome />}
          </Panel>
          {!pdfCollapsed && <PanelResizeHandle className="panel-resize-handle" />}
          {!pdfCollapsed && (
            <Panel id="pdf" order={3} defaultSize={30} minSize={15}>
              <PdfPane />
            </Panel>
          )}
          {aiOpen && <PanelResizeHandle className="panel-resize-handle" />}
          {aiOpen && (
            <Panel id="ai" order={4} defaultSize={20} minSize={15}>
              <AiPanel />
            </Panel>
          )}
        </PanelGroup>
        {drawerOpen && <BottomDrawer />}
      </main>
      <StatusBar />
    </div>
  );
}
