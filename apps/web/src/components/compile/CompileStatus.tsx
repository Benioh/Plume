import { useCompileStore } from "../../stores/compileStore";

export function CompileStatus() {
  const latest = useCompileStore((state) => state.latest);
  return <span className={`status-pill ${latest?.status ?? "idle"}`}>{latest?.status ?? "Idle"}</span>;
}
