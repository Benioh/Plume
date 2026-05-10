import { AlertCircle, AlertTriangle, CheckCircle2, GitBranch, Loader2, Zap, ZapOff } from "lucide-react";
import { useEditorStore } from "../../stores/editorStore";
import { useCompileStore } from "../../stores/compileStore";
import { useUiStore } from "../../stores/uiStore";
import { useProjectStore } from "../../stores/projectStore";

export function StatusBar() {
  const cursorLine = useEditorStore((s) => s.cursorLine);
  const cursorColumn = useEditorStore((s) => s.cursorColumn);
  const currentFile = useEditorStore((s) => s.currentFile);
  const diagnostics = useEditorStore((s) => s.diagnostics);
  const project = useProjectStore((s) => s.project);
  const latest = useCompileStore((s) => s.latest);
  const compiling = useCompileStore((s) => s.compiling);
  const autoCompile = useCompileStore((s) => s.autoCompile);
  const toggleAutoCompile = useCompileStore((s) => s.toggleAutoCompile);
  const openDrawer = useUiStore((s) => s.openDrawer);

  const errors = diagnostics.filter((d) => d.severity === "error").length;
  const warnings = diagnostics.filter((d) => d.severity === "warning").length;

  return (
    <footer className="statusbar" aria-label="Status">
      <span className="statusbar-item statusbar-item--readonly">
        <GitBranch size={11} /> main
      </span>
      <span className="statusbar-item statusbar-item--readonly">
        Ln {cursorLine}, Col {cursorColumn}
      </span>
      {currentFile && (
        <span className="statusbar-item statusbar-item--readonly">{detectLanguage(currentFile)}</span>
      )}

      <span className="statusbar-spacer" />

      <button
        type="button"
        className="statusbar-item"
        onClick={() => openDrawer("diagnostics")}
        title="Open diagnostics"
      >
        <AlertCircle size={11} /> {errors}
        <AlertTriangle size={11} style={{ marginLeft: 6 }} /> {warnings}
      </button>
      <button type="button" className="statusbar-item" onClick={() => openDrawer("compile")}>
        {compiling ? (
          <>
            <Loader2 size={11} className="spin" /> Compiling…
          </>
        ) : latest?.status === "success" ? (
          <>
            <CheckCircle2 size={11} /> Built
          </>
        ) : latest?.status === "failed" ? (
          <>
            <AlertCircle size={11} /> Failed
          </>
        ) : (
          <>Logs</>
        )}
      </button>
      <button
        type="button"
        className="statusbar-item"
        onClick={() => toggleAutoCompile()}
        disabled={!project}
        title={autoCompile ? "Auto-compile is on" : "Auto-compile is off"}
      >
        {autoCompile ? <Zap size={11} /> : <ZapOff size={11} />} Auto
      </button>
    </footer>
  );
}

function detectLanguage(path: string): string {
  if (path.endsWith(".bib")) return "BibTeX";
  if (path.endsWith(".md")) return "Markdown";
  if (path.endsWith(".tex") || path.endsWith(".cls") || path.endsWith(".sty")) return "LaTeX";
  return "Text";
}
