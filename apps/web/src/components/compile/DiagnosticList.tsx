import { EmptyState } from "../ui";
import { useEditorStore } from "../../stores/editorStore";

export function DiagnosticList() {
  const diagnostics = useEditorStore((s) => s.diagnostics);
  if (!diagnostics.length) {
    return <EmptyState title="No problems" description="Diagnostics from the latest compile appear here." />;
  }
  return (
    <div className="diagnostic-list">
      {diagnostics.map((diagnostic, index) => (
        <div className={`diagnostic ${diagnostic.severity}`} key={`${diagnostic.raw}-${index}`}>
          <strong style={{ textTransform: "capitalize" }}>{diagnostic.severity}</strong>
          <span className="muted" style={{ marginLeft: 6 }}>
            {diagnostic.filePath ?? "project"}{diagnostic.line ? `:${diagnostic.line}` : ""}
          </span>
          <p>{diagnostic.message}</p>
        </div>
      ))}
    </div>
  );
}
