#!/usr/bin/env node
// Self-contained image generator. Reads OPENAI_API_KEY and base URL from
// `~/.codex` (auth.json + config.toml) so the caller does not have to. Saves
// PNG/JPG/WebP into `<cwd>/figures` (override with --output-dir).

import { mkdir, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

function parseArgs(argv) {
  const out = { positional: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--") {
      out.positional.push(...argv.slice(i + 1));
      break;
    }
    if (a === "--name") out.name = argv[++i];
    else if (a === "--size") out.size = argv[++i];
    else if (a === "--output-dir") out.outputDir = argv[++i];
    else if (a === "--model") out.model = argv[++i];
    else if (a === "--image-model") out.imageModel = argv[++i];
    else if (a === "--quality") out.quality = argv[++i];
    else if (a.startsWith("--name=")) out.name = a.slice("--name=".length);
    else if (a.startsWith("--size=")) out.size = a.slice("--size=".length);
    else if (a.startsWith("--output-dir=")) out.outputDir = a.slice("--output-dir=".length);
    else if (a.startsWith("--model=")) out.model = a.slice("--model=".length);
    else if (a.startsWith("--image-model=")) out.imageModel = a.slice("--image-model=".length);
    else if (a.startsWith("--quality=")) out.quality = a.slice("--quality=".length);
    else out.positional.push(a);
  }
  return out;
}

async function readJsonIfExists(p) {
  try {
    return JSON.parse(await readFile(p, "utf8"));
  } catch {
    return null;
  }
}

async function readTextIfExists(p) {
  try {
    return await readFile(p, "utf8");
  } catch {
    return null;
  }
}

function parseCodexConfigToml(text) {
  if (!text) return {};
  const result = { providers: {} };
  let section = null;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/(^|\s)#.*$/, "").trim();
    if (!line) continue;
    const sectionMatch = line.match(/^\[([^\]]+)\]$/);
    if (sectionMatch) {
      section = sectionMatch[1];
      continue;
    }
    const kv = line.match(/^([A-Za-z0-9_]+)\s*=\s*"([^"]*)"\s*$/);
    if (!kv) continue;
    const [, key, value] = kv;
    if (!section) {
      if (key === "model") result.model = value;
      else if (key === "model_provider") result.modelProvider = value;
      continue;
    }
    const providerMatch = section.match(/^model_providers\.([A-Za-z0-9_-]+)$/);
    if (providerMatch) {
      const name = providerMatch[1];
      const bucket = (result.providers[name] ||= {});
      if (key === "base_url") bucket.baseUrl = value;
      else if (key === "name") bucket.displayName = value;
      else if (key === "wire_api") bucket.wireApi = value;
    }
  }
  return result;
}

function sanitizeBasename(value) {
  const sanitized = String(value)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return sanitized || "generated-image";
}

async function loadCodexEnv() {
  const home = os.homedir();
  const auth = await readJsonIfExists(path.join(home, ".codex", "auth.json"));
  const tomlText = await readTextIfExists(path.join(home, ".codex", "config.toml"));
  const config = parseCodexConfigToml(tomlText);
  const providerName = config.modelProvider || Object.keys(config.providers || {})[0];
  const provider = providerName ? config.providers?.[providerName] : undefined;
  return {
    apiKey: auth?.OPENAI_API_KEY,
    baseUrl: provider?.baseUrl,
    model: config.model
  };
}

function detectExtension(buffer) {
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "png";
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "jpg";
  }
  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "webp";
  }
  return "bin";
}

function normalizeBase64(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const dataUrlMatch = trimmed.match(/^data:.*?;base64,(.+)$/);
  return dataUrlMatch ? dataUrlMatch[1] : trimmed;
}

function collectImageBase64(eventPayload) {
  const candidates = [
    eventPayload?.item,
    eventPayload?.output_item,
    eventPayload?.response?.output?.[eventPayload?.output_index],
    eventPayload?.data
  ];
  for (const candidate of candidates) {
    if (candidate && candidate.type === "image_generation_call" && candidate.result) {
      return normalizeBase64(candidate.result);
    }
  }
  return null;
}

function takeNextSseEvent(bufferedText) {
  const match = /\r?\n\r?\n/.exec(bufferedText);
  if (!match || match.index === undefined) {
    return { rawEvent: null, rest: bufferedText };
  }
  const rawEvent = bufferedText.slice(0, match.index);
  const rest = bufferedText.slice(match.index + match[0].length);
  return { rawEvent, rest };
}

function parseSseEvent(rawEvent) {
  let eventName = "";
  const dataLines = [];
  for (const line of rawEvent.split(/\n/)) {
    if (!line || line.startsWith(":")) continue;
    if (line.startsWith("event:")) {
      eventName = line.slice("event:".length).trim();
      continue;
    }
    if (line.startsWith("data:")) {
      dataLines.push(line.slice("data:".length).trimStart());
    }
  }
  const data = dataLines.join("\n");
  if (!data || data === "[DONE]") return null;
  try {
    const payload = JSON.parse(data);
    return { eventName: eventName || payload.type || "", payload };
  } catch (error) {
    return { eventName, payload: { raw: data, parse_error: error.message } };
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const prompt = args.positional.join(" ").trim();
  if (!prompt) {
    console.error(
      'Usage: run.mjs [--name BASENAME] [--size 1536x1024] [--output-dir DIR] [--model MODEL] [--image-model NAME] [--quality high|medium|low] -- "<prompt>"'
    );
    process.exit(2);
  }

  const codex = await loadCodexEnv();
  const apiKey = process.env.OPENAI_API_KEY || codex.apiKey;
  if (!apiKey) {
    console.error(
      "Missing API key. Set OPENAI_API_KEY in env or populate ~/.codex/auth.json with OPENAI_API_KEY."
    );
    process.exit(2);
  }

  const baseUrl = process.env.RESPONSES_URL_BASE || codex.baseUrl;
  if (!baseUrl && !process.env.RESPONSES_URL) {
    console.error(
      "Missing base URL. Set RESPONSES_URL or RESPONSES_URL_BASE, or configure [model_providers.<name>] base_url in ~/.codex/config.toml."
    );
    process.exit(2);
  }
  const endpoint =
    process.env.RESPONSES_URL || `${baseUrl.replace(/\/+$/, "")}/responses`;

  const outerModel = args.model || process.env.OUTER_MODEL || codex.model || "gpt-5.5";
  const imageModel = args.imageModel || process.env.IMAGE_MODEL || "gpt-image-2";
  const size = args.size || process.env.IMAGE_SIZE || "1536x1024";
  const quality = args.quality || process.env.IMAGE_QUALITY || "high";
  const outputDir = path.resolve(
    args.outputDir || process.env.OUTPUT_DIR || path.resolve(process.cwd(), "figures")
  );
  const basename = sanitizeBasename(args.name || prompt);

  console.error(
    `generate-image: model=${outerModel} size=${size} -> ${outputDir}/${basename}-NN.png`
  );

  const body = {
    model: outerModel,
    stream: true,
    input: [
      {
        role: "user",
        content: [{ type: "input_text", text: prompt }]
      }
    ],
    tools: [
      {
        type: "image_generation",
        model: imageModel,
        size,
        quality
      }
    ]
  };

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "text/event-stream, application/json",
      authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`HTTP ${response.status} ${response.statusText}\n${errorText}`);
    process.exit(1);
  }

  if (!response.body) {
    console.error("Response body is empty.");
    process.exit(1);
  }

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("text/event-stream")) {
    const nonStreamBody = await response.text();
    console.error(
      `Expected text/event-stream but received ${contentType || "unknown"}\n${nonStreamBody}`
    );
    process.exit(1);
  }

  const state = { imageCount: 0, savedPaths: [], failurePayload: null };

  const handleParsedEvent = async (parsed) => {
    if (!parsed) return;
    const { eventName, payload } = parsed;
    if (eventName) console.error(`event: ${eventName}`);
    if (eventName === "response.failed" || payload.type === "response.failed") {
      state.failurePayload = payload;
    }
    if (
      eventName === "response.output_item.done" ||
      payload.type === "response.output_item.done"
    ) {
      const imageBase64 = collectImageBase64(payload);
      if (imageBase64) {
        state.imageCount += 1;
        const buffer = Buffer.from(imageBase64, "base64");
        const ext = detectExtension(buffer);
        const filename = `${basename}-${String(state.imageCount).padStart(2, "0")}.${ext}`;
        const destination = path.join(outputDir, filename);
        await mkdir(outputDir, { recursive: true });
        await writeFile(destination, buffer);
        state.savedPaths.push(destination);
        console.error(`saved: ${destination}`);
        // Echo the saved path on stdout so the caller can capture it.
        console.log(destination);
      }
    }
  };

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    pending += decoder.decode(value, { stream: true });
    while (true) {
      const { rawEvent, rest } = takeNextSseEvent(pending);
      if (rawEvent === null) break;
      pending = rest;
      await handleParsedEvent(parseSseEvent(rawEvent));
    }
  }
  pending += decoder.decode();
  while (true) {
    const { rawEvent, rest } = takeNextSseEvent(pending);
    if (rawEvent === null) break;
    pending = rest;
    await handleParsedEvent(parseSseEvent(rawEvent));
  }
  if (pending.trim()) {
    await handleParsedEvent(parseSseEvent(pending.trim()));
  }

  if (!state.savedPaths.length) {
    if (state.failurePayload) {
      console.error(`Generation failed: ${JSON.stringify(state.failurePayload, null, 2)}`);
    } else {
      console.error("Stream completed but no image_generation_call result was found.");
    }
    process.exit(1);
  }

  console.error(`done: ${state.savedPaths.join(", ")}`);
}

main().catch((error) => {
  console.error(error.stack || error.message || String(error));
  process.exit(1);
});
