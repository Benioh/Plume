import { useMemo } from "react";
import { EmptyState } from "../ui";
import { useCompileStore } from "../../stores/compileStore";

export function CompileLog() {
  const log = useCompileStore((s) => s.log);
  const latest = useCompileStore((s) => s.latest);
  const text = useMemo(() => log.join("") || latest?.error || "", [log, latest?.error]);
  if (!text) return <EmptyState title="No compile output" description="Run a compile to see logs here." />;
  return <pre className="log-view">{text}</pre>;
}
