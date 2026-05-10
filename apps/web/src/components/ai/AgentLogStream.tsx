import { useMemo } from "react";
import { EmptyState } from "../ui";
import { useActiveConversation } from "../../stores/aiStore";

export function AgentLogStream() {
  const log = useActiveConversation()?.log ?? [];
  const text = useMemo(() => log.join(""), [log]);
  if (!text) return <EmptyState title="No agent output" description="Agent logs stream here while a request is running." />;
  return <pre className="log-view">{text}</pre>;
}
