import { useEffect, useRef } from "react";
import { Bot, Check, Eraser, X } from "lucide-react";
import { ConversationTabs } from "../ai/ConversationTabs";
import { AgentRuntimeSelector } from "../ai/AgentRuntimeSelector";
import { AiChat } from "../ai/AiChat";
import { InlineDiffCard } from "../ai/InlineDiffCard";
import { Button, EmptyState, IconButton, Spinner, toast } from "../ui";
import { cn } from "../../lib/cn";
import { useAiStore, useActiveConversation } from "../../stores/aiStore";

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function AiPanel() {
  const conversation = useActiveConversation();
  const acceptAll = useAiStore((s) => s.acceptAll);
  const rejectAll = useAiStore((s) => s.rejectAll);
  const clearMessages = useAiStore((s) => s.clearMessages);
  const newConversation = useAiStore((s) => s.newConversation);
  const listRef = useRef<HTMLDivElement>(null);

  const messages = conversation?.messages ?? [];
  const diff = conversation?.diff;
  const pending = !!conversation?.pending;

  const lastMessageLength = messages[messages.length - 1]?.text.length ?? 0;
  useEffect(() => {
    const node = listRef.current;
    if (!node) return;
    node.scrollTop = node.scrollHeight;
  }, [messages.length, lastMessageLength, pending, diff?.files.length]);

  const guard = async <T,>(fn: () => Promise<T>, ok: string) => {
    try {
      await fn();
      toast.success(ok);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const showRuntimeSelector = !!conversation && !conversation.sessionId && messages.length === 0 && !pending && !diff?.files.length;

  return (
    <aside className="ai-panel" aria-label="AI assistant">
      <div className="ai-panel-header">
        <ConversationTabs />
        <span style={{ flex: 1 }} />
        {conversation && messages.length > 0 && (
          <IconButton
            icon={<Eraser size={13} />}
            label="Clear conversation"
            size="sm"
            onClick={() => clearMessages(conversation.id)}
          />
        )}
      </div>

      <div className="ai-messages" ref={listRef}>
        {!conversation ? (
          <EmptyState
            icon={<Bot size={20} />}
            title="No conversation"
            description="Open a new conversation to start chatting with the agent."
            actions={
              <Button variant="primary" size="sm" onClick={() => newConversation()}>
                New conversation
              </Button>
            }
          />
        ) : showRuntimeSelector ? (
          <AgentRuntimeSelector conversation={conversation} />
        ) : messages.length === 0 && !pending && !diff?.files.length ? (
          <EmptyState
            icon={<Bot size={20} />}
            title="AI assistant"
            description="Describe what to change. Suggestions appear inline as reviewable diffs."
          />
        ) : (
          <>
            {messages.map((m) => (
              <div key={m.id} className={cn("ai-msg", `ai-msg--${m.role}`)}>
                <div className="ai-msg-meta">
                  {m.role === "user" ? "You" : m.role === "agent" ? "Agent" : "System"} · {formatTime(m.timestamp)}
                  {m.streaming && <span style={{ marginLeft: 6, display: "inline-flex" }}><Spinner size="sm" /></span>}
                </div>
                {m.tools && m.tools.length > 0 && (
                  <div className="stack" style={{ gap: 4, marginBottom: 6 }}>
                    {m.tools.map((t, i) => (
                      <div key={i} className="muted" style={{ fontSize: 12 }}>
                        ▸ {t.name}{t.detail ? ` · ${t.detail}` : ""}
                      </div>
                    ))}
                  </div>
                )}
                <div className="ai-msg-bubble">
                  {m.text || (m.streaming ? <span className="muted">Thinking…</span> : null)}
                </div>
              </div>
            ))}
            {pending && !messages.some((m) => m.streaming) && (
              <div className="ai-msg ai-msg--agent">
                <div className="ai-msg-meta">Agent · thinking</div>
                <div className="ai-msg-bubble" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <Spinner /> <span className="muted">Working…</span>
                </div>
              </div>
            )}

            {diff && diff.files.length > 0 && (
              <div className="ai-msg">
                <div className="ai-msg-meta" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <strong style={{ color: "var(--color-text)" }}>Pending changes</strong>
                  <span style={{ flex: 1 }} />
                  <Button size="sm" variant="primary" leftIcon={<Check size={12} />} onClick={() => guard(() => acceptAll(conversation!.id), "All accepted")}>
                    Accept all
                  </Button>
                  <Button size="sm" variant="ghost" leftIcon={<X size={12} />} onClick={() => guard(() => rejectAll(conversation!.id), "All rejected")}>
                    Reject all
                  </Button>
                </div>
                <div className="stack" style={{ gap: 6 }}>
                  {diff.files.map((file) => (
                    <InlineDiffCard key={file.path} file={file} />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <AiChat />
    </aside>
  );
}
