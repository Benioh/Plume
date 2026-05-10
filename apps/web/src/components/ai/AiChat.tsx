import { useEffect, useRef, useState } from "react";
import { Send, Square, Sparkles } from "lucide-react";
import { Button, Textarea, toast } from "../ui";
import { api } from "../../api/client";
import { useAiStore, useActiveConversation } from "../../stores/aiStore";
import { cn } from "../../lib/cn";

const QUICK = [
  "Polish the selected text.",
  "Fix compile errors.",
  "Tighten the abstract.",
  "Make writing more academic.",
  "Check citations and references.",
  "Suggest a stronger conclusion."
];

export function AiChat() {
  const [text, setText] = useState("");
  const [showQuick, setShowQuick] = useState(false);
  const send = useAiStore((s) => s.send);
  const newConversation = useAiStore((s) => s.newConversation);
  const conversation = useActiveConversation();
  const taRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest(".ai-quick-popover-host")) setShowQuick(false);
    };
    if (showQuick) {
      document.addEventListener("mousedown", onClick);
      return () => document.removeEventListener("mousedown", onClick);
    }
  }, [showQuick]);

  const submit = async () => {
    const message = text.trim();
    if (!message) return;
    let convId = conversation?.id;
    if (!convId) {
      convId = newConversation();
    } else if (conversation?.pending) {
      return;
    }
    setText("");
    try {
      await send(convId, message);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const stop = async () => {
    if (!conversation?.sessionId) return;
    try {
      await api.stopAgent(conversation.sessionId);
      toast.info("Agent stopped");
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const pending = !!conversation?.pending;

  return (
    <div className="ai-input">
      <Textarea
        ref={taRef}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.metaKey && !e.ctrlKey) {
            e.preventDefault();
            void submit();
          }
        }}
        placeholder="Ask the agent to edit, review, or summarise…"
        style={{ minHeight: 64 }}
      />
      <div className="ai-input-actions">
        <div className="ai-quick-popover-host" style={{ position: "relative" }}>
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<Sparkles size={13} />}
            onClick={() => setShowQuick((v) => !v)}
          >
            Quick prompts
          </Button>
          {showQuick && (
            <div
              className="context-menu"
              style={{ position: "absolute", left: 0, bottom: "calc(100% + 4px)", minWidth: 240 }}
              role="menu"
            >
              {QUICK.map((q) => (
                <button
                  key={q}
                  type="button"
                  className="context-menu-item"
                  onClick={() => {
                    setText(q);
                    setShowQuick(false);
                    setTimeout(() => taRef.current?.focus(), 0);
                  }}
                >
                  {q}
                </button>
              ))}
            </div>
          )}
        </div>
        <span style={{ flex: 1 }} />
        {pending ? (
          <Button variant="ghost" size="sm" leftIcon={<Square size={12} />} onClick={() => void stop()}>
            Stop
          </Button>
        ) : (
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Send size={13} />}
            onClick={() => void submit()}
            disabled={!text.trim()}
            className={cn(pending && "is-pending")}
          >
            Send
          </Button>
        )}
      </div>
    </div>
  );
}
