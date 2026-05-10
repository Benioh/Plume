import type { AgentMessage, AgentSessionInfo, FallbackProviderConfig } from "@plume/shared";
import type { WsHub } from "../../http/ws/wsServer";
import { buildPrompt } from "./AgentRuntime";

export class ApiFallbackRuntime {
  constructor(private ws: WsHub) {}

  async run(session: AgentSessionInfo, message: AgentMessage, config?: FallbackProviderConfig): Promise<void> {
    const missing: string[] = [];
    if (!config?.baseUrl) missing.push("base URL");
    if (!config?.apiKey) missing.push("API key");
    if (!config?.model) missing.push("model");
    if (missing.length > 0 || !config) {
      throw new Error(`Fallback API is not configured. Set ${missing.join(", ")} in the AI panel (gear icon next to Fallback).`);
    }
    const prompt = buildPrompt(message);
    const text = config.providerType === "anthropic-compatible" ? await callAnthropic(config, prompt) : await callOpenAiCompatible(config, prompt);
    session.lastReply = text;
    this.ws.broadcast({ type: "agent:stdout", sessionId: session.sessionId, text });
  }
}

async function callOpenAiCompatible(config: FallbackProviderConfig, prompt: string): Promise<string> {
  const response = await fetch(joinUrl(config.baseUrl, "/chat/completions"), {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${config.apiKey}`
    },
    body: JSON.stringify({
      model: config.model,
      messages: [{ role: "user", content: prompt }]
    })
  });
  if (!response.ok) {
    throw new Error(`Fallback API request failed with ${response.status}`);
  }
  const json = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
  return json.choices?.[0]?.message?.content ?? "";
}

async function callAnthropic(config: FallbackProviderConfig, prompt: string): Promise<string> {
  const response = await fetch(joinUrl(config.baseUrl, "/messages"), {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": config.apiKey,
      "anthropic-version": "2023-06-01"
    },
    body: JSON.stringify({
      model: config.model,
      max_tokens: 4096,
      messages: [{ role: "user", content: prompt }]
    })
  });
  if (!response.ok) {
    throw new Error(`Fallback API request failed with ${response.status}`);
  }
  const json = (await response.json()) as { content?: Array<{ text?: string }> };
  return json.content?.map((part) => part.text ?? "").join("\n") ?? "";
}

function joinUrl(baseUrl: string, suffix: string): string {
  return `${baseUrl.replace(/\/+$/, "")}${suffix}`;
}
