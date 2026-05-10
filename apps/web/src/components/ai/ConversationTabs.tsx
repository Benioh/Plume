import { useEffect, useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import type { AgentRuntimeKind } from "@plume/shared";
import { useAiStore } from "../../stores/aiStore";
import { Spinner, toast } from "../ui";
import { cn } from "../../lib/cn";

const RUNTIMES: Array<{ id: AgentRuntimeKind; label: string }> = [
  { id: "codex", label: "Codex" },
  { id: "claude", label: "Claude" },
  { id: "fallback-api", label: "Fallback" }
];

function dotClass(runtime: AgentRuntimeKind): string {
  if (runtime === "codex") return "ai-tab__dot ai-tab__dot--codex";
  if (runtime === "claude") return "ai-tab__dot ai-tab__dot--claude";
  return "ai-tab__dot ai-tab__dot--fallback_api";
}

export function ConversationTabs() {
  const conversations = useAiStore((s) => s.conversations);
  const activeId = useAiStore((s) => s.activeId);
  const setActive = useAiStore((s) => s.setActive);
  const newConversation = useAiStore((s) => s.newConversation);
  const closeConversation = useAiStore((s) => s.closeConversation);
  const detections = useAiStore((s) => s.detections);
  const detect = useAiStore((s) => s.detect);
  const [menuOpen, setMenuOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void detect();
  }, [detect]);

  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (event: MouseEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [menuOpen]);

  const detectedFor = (kind: AgentRuntimeKind): boolean => {
    if (kind === "codex") return !!detections?.codex.available;
    if (kind === "claude") return !!detections?.claude.available;
    return true;
  };

  const handleClose = async (id: string, pending: boolean) => {
    if (pending) {
      const ok = window.confirm("This conversation is still running. Close it anyway?");
      if (!ok) return;
    }
    try {
      await closeConversation(id);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <div className="ai-tabs" ref={wrapperRef}>
      {conversations.map((c) => {
        const isActive = c.id === activeId;
        return (
          <div
            key={c.id}
            className={cn("ai-tab", isActive && "is-active")}
            role="tab"
            aria-selected={isActive}
            onClick={() => setActive(c.id)}
            title={c.title}
          >
            <span className={dotClass(c.runtime)} />
            <span className="ai-tab__title">{c.title}</span>
            {c.pending && (
              <span className="ai-tab__spinner">
                <Spinner size="sm" />
              </span>
            )}
            <span
              className="ai-tab__close"
              role="button"
              aria-label={`Close ${c.title}`}
              onClick={(e) => {
                e.stopPropagation();
                void handleClose(c.id, c.pending);
              }}
            >
              <X size={10} />
            </span>
          </div>
        );
      })}
      <div className="ai-tabs__new">
        <button
          type="button"
          className="ai-tab ai-tab--new"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label="New conversation"
          title="New conversation"
        >
          <Plus size={12} />
        </button>
        {menuOpen && (
          <div className="context-menu ai-tabs__menu" role="menu">
            {RUNTIMES.map((r) => {
              const ok = detectedFor(r.id);
              return (
                <button
                  key={r.id}
                  type="button"
                  className="context-menu-item"
                  onClick={() => {
                    setMenuOpen(false);
                    newConversation(r.id);
                  }}
                  title={ok ? `${r.label} runtime available` : `${r.label} runtime not detected`}
                >
                  <span className={dotClass(r.id)} style={{ marginRight: 6 }} />
                  {r.label}
                  {!ok && <span className="muted" style={{ marginLeft: 6, fontSize: 11 }}>(not detected)</span>}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
