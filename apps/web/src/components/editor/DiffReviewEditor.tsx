import type { FileDiff } from "@plume/shared";

export function DiffReviewEditor({ file }: { file?: FileDiff }) {
  if (!file) return <div className="muted" style={{ padding: 12 }}>No file diff selected.</div>;

  const lines: { kind: "context" | "add" | "delete" | "hunk"; text: string; key: string }[] = [];
  let n = 0;
  for (const hunk of file.hunks) {
    lines.push({ kind: "hunk", text: `@@ -${hunk.oldStart},${hunk.oldLines} +${hunk.newStart},${hunk.newLines} @@`, key: `h-${hunk.id}` });
    for (const ln of hunk.lines) {
      lines.push({ kind: ln.type === "add" ? "add" : ln.type === "delete" ? "delete" : "context", text: ln.content, key: `${hunk.id}-${n++}` });
    }
  }

  return (
    <div style={{ fontFamily: "var(--font-mono)", fontSize: "var(--fs-sm)" }}>
      {lines.map((l) => {
        if (l.kind === "hunk") {
          return (
            <div key={l.key} style={{ padding: "4px 12px", color: "var(--color-text-soft)", background: "var(--color-bg-subtle)", borderTop: "1px solid var(--color-border)", borderBottom: "1px solid var(--color-border)" }}>
              {l.text}
            </div>
          );
        }
        const sign = l.kind === "add" ? "+" : l.kind === "delete" ? "−" : " ";
        const bg = l.kind === "add" ? "rgba(47,138,72,0.10)" : l.kind === "delete" ? "rgba(208,68,55,0.10)" : "transparent";
        const color = l.kind === "add" ? "var(--color-success)" : l.kind === "delete" ? "var(--color-danger)" : "var(--color-text)";
        return (
          <div key={l.key} style={{ padding: "1px 12px", background: bg, color, whiteSpace: "pre" }}>
            <span style={{ display: "inline-block", width: 12, color: "var(--color-text-soft)" }}>{sign}</span>
            {l.text}
          </div>
        );
      })}
    </div>
  );
}
