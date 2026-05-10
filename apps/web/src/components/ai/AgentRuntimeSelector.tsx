import { useEffect, useState } from "react";
import { AlertCircle, Bot, CheckCircle2, Cloud, Code2, Settings2, SquareTerminal, type LucideIcon } from "lucide-react";
import type { AgentRuntimeKind } from "@plume/shared";
import { Field, Input, Select, toast } from "../ui";
import { cn } from "../../lib/cn";
import { useAiStore, type Conversation } from "../../stores/aiStore";

const RUNTIMES: Array<{ id: AgentRuntimeKind; label: string; meta: string; icon: LucideIcon }> = [
  { id: "codex", label: "Codex", meta: "local CLI", icon: Code2 },
  { id: "claude", label: "Claude", meta: "local CLI", icon: SquareTerminal },
  { id: "fallback-api", label: "Fallback", meta: "custom API", icon: Cloud }
];

type Props = {
  conversation: Conversation;
};

export function AgentRuntimeSelector({ conversation }: Props) {
  const setRuntime = useAiStore((s) => s.setRuntime);
  const setFallbackConfig = useAiStore((s) => s.setFallbackConfig);
  const detections = useAiStore((s) => s.detections);
  const [showConfig, setShowConfig] = useState(conversation.runtime === "fallback-api");

  useEffect(() => {
    setShowConfig(conversation.runtime === "fallback-api");
  }, [conversation.runtime]);

  const locked = !!conversation.sessionId;
  const fallbackReady =
    !!conversation.fallbackConfig.baseUrl &&
    !!conversation.fallbackConfig.apiKey &&
    !!conversation.fallbackConfig.model;

  const detectedFor = (kind: AgentRuntimeKind): boolean => {
    if (kind === "codex") return !!detections?.codex.available;
    if (kind === "claude") return !!detections?.claude.available;
    return fallbackReady;
  };

  const statusFor = (kind: AgentRuntimeKind): string => {
    if (kind === "fallback-api") return fallbackReady ? "Ready" : "Needs config";
    return detectedFor(kind) ? "Detected" : "Not detected";
  };

  const handleSelect = (kind: AgentRuntimeKind) => {
    if (locked) {
      toast.info("Open a new tab to switch runtime");
      return;
    }
    const ok = setRuntime(conversation.id, kind);
    if (ok && kind === "fallback-api") setShowConfig(true);
  };

  return (
    <div className="ai-runtime-start">
      <div className="ai-runtime-start__head">
        <span className="ai-runtime-start__mark"><Bot size={16} /></span>
        <div>
          <h3>Choose agent</h3>
          <p>{conversation.title}</p>
        </div>
      </div>
      <div className="ai-runtime-options">
        {RUNTIMES.map((runtime) => {
          const active = conversation.runtime === runtime.id;
          const ok = detectedFor(runtime.id);
          const Icon = runtime.icon;
          return (
            <button
              key={runtime.id}
              type="button"
              className={cn("ai-runtime-option", active && "is-active")}
              disabled={locked && !active}
              onClick={() => handleSelect(runtime.id)}
            >
              <span className="ai-runtime-option__icon"><Icon size={17} /></span>
              <span className="ai-runtime-option__body">
                <span className="ai-runtime-option__label">{runtime.label}</span>
                <span className="ai-runtime-option__meta">{runtime.meta}</span>
              </span>
              <span className={cn("ai-runtime-option__status", ok ? "is-ok" : "is-warn")}>
                {ok ? <CheckCircle2 size={13} /> : <AlertCircle size={13} />}
                {statusFor(runtime.id)}
              </span>
            </button>
          );
        })}
      </div>
      {conversation.runtime === "fallback-api" && (
        <div className="ai-runtime-config">
          <button
            type="button"
            className="ai-runtime-config__toggle"
            onClick={() => setShowConfig((v) => !v)}
            aria-expanded={showConfig}
          >
            <Settings2 size={14} />
            Fallback API
          </button>
          {showConfig && (
            <div className="ai-runtime-config__fields">
              <Field label="Provider">
                <Select
                  value={conversation.fallbackConfig.providerType}
                  onChange={(e) =>
                    setFallbackConfig(conversation.id, {
                      providerType: e.target.value as Conversation["fallbackConfig"]["providerType"]
                    })
                  }
                >
                  <option value="openai-compatible">OpenAI-compatible</option>
                  <option value="anthropic-compatible">Anthropic-compatible</option>
                </Select>
              </Field>
              <Field label="Base URL">
                <Input
                  value={conversation.fallbackConfig.baseUrl}
                  onChange={(e) => setFallbackConfig(conversation.id, { baseUrl: e.target.value })}
                  placeholder="https://api.openai.com/v1"
                />
              </Field>
              <Field label="Model">
                <Input
                  value={conversation.fallbackConfig.model}
                  onChange={(e) => setFallbackConfig(conversation.id, { model: e.target.value })}
                  placeholder="gpt-4o-mini"
                />
              </Field>
              <Field label="API key">
                <Input
                  value={conversation.fallbackConfig.apiKey}
                  onChange={(e) => setFallbackConfig(conversation.id, { apiKey: e.target.value })}
                  type="password"
                  placeholder="sk-..."
                />
              </Field>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
