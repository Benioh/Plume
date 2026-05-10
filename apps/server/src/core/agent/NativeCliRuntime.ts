import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { execa } from "execa";
import type { AgentMessage } from "@plume/shared";
import type { WsHub } from "../../http/ws/wsServer";
import { redact } from "../../logger";
import { buildPrompt } from "./AgentRuntime";
import type { AgentSessionRecord, NativeProcessHandle } from "./AgentSession";

export class NativeCliRuntime {
  constructor(
    private binaryName: "codex" | "claude",
    private ws: WsHub
  ) {}

  async run(session: AgentSessionRecord, message: AgentMessage): Promise<NativeProcessHandle | undefined> {
    const binaryPath = await this.findBinary();
    if (!binaryPath) {
      throw new Error(`No native ${this.binaryName} runtime found. Install it or use a custom API provider.`);
    }
    const help = await execa(binaryPath, ["--help"], { reject: false, timeout: 5000 });
    const prompt = buildPrompt(message);
    const args = this.nonInteractiveArgs(help.stdout + "\n" + help.stderr, prompt, session.workspacePath);
    session.status = "running";
    this.ws.broadcast({ type: "agent:start", sessionId: session.sessionId, runtime: session.runtime });
    if (!args.length) {
      const ptyHandle = await this.runPty(binaryPath, session, prompt);
      if (ptyHandle) {
        session.process = ptyHandle;
        return ptyHandle;
      }
    }
    const child = spawn(binaryPath, args, {
      cwd: session.workspacePath,
      stdio: "pipe",
      env: this.childEnv()
    });
    const stdoutChunks: string[] = [];
    const stderrChunks: string[] = [];
    const replyChunks: string[] = [];
    const useJsonStream = this.usesJsonStream(args);
    let lineBuffer = "";

    const handleJsonLine = (line: string) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      try {
        const event = JSON.parse(trimmed);
        this.dispatchJsonEvent(session.sessionId, event, replyChunks);
      } catch {
        this.ws.broadcast({ type: "agent:delta", sessionId: session.sessionId, text: trimmed + "\n" });
        replyChunks.push(trimmed + "\n");
      }
    };

    child.stdout.on("data", (chunk) => {
      const text = String(chunk);
      stdoutChunks.push(text);
      this.ws.broadcast({ type: "agent:stdout", sessionId: session.sessionId, text: redact(text) });
      if (useJsonStream) {
        lineBuffer += text;
        let newlineIndex = lineBuffer.indexOf("\n");
        while (newlineIndex !== -1) {
          handleJsonLine(lineBuffer.slice(0, newlineIndex));
          lineBuffer = lineBuffer.slice(newlineIndex + 1);
          newlineIndex = lineBuffer.indexOf("\n");
        }
      }
    });
    child.stderr.on("data", (chunk) => {
      const text = String(chunk);
      stderrChunks.push(text);
      this.ws.broadcast({ type: "agent:stderr", sessionId: session.sessionId, text: redact(text) });
    });
    if (!args.length) {
      child.stdin.write(prompt);
    }
    child.stdin.end();
    const handle = new ChildProcessHandle(child, () => {
      if (useJsonStream && lineBuffer.trim()) {
        handleJsonLine(lineBuffer);
        lineBuffer = "";
      }
      const reply = useJsonStream ? replyChunks.join("") : stdoutChunks.join("");
      session.lastReply = stripAnsi(reply).trim() || undefined;
    }, (code, signal) => {
      const stderr = stripAnsi(stderrChunks.join("")).trim();
      const suffix = stderr ? `: ${stderr.slice(0, 1200)}` : "";
      return `${this.binaryName} exited with ${signal ? `signal ${signal}` : `code ${code}`}${suffix}`;
    });
    session.process = handle;
    return handle;
  }

  private usesJsonStream(args: string[]): boolean {
    return args.includes("stream-json") || args.includes("--json");
  }

  private dispatchJsonEvent(sessionId: string, event: unknown, replyChunks: string[]): void {
    if (!event || typeof event !== "object") return;
    const e = event as Record<string, unknown>;
    if (e.type === "stream_event" && e.event && typeof e.event === "object") {
      const inner = e.event as Record<string, unknown>;
      if (inner.type === "content_block_delta" && inner.delta && typeof inner.delta === "object") {
        const delta = inner.delta as Record<string, unknown>;
        if (delta.type === "text_delta" && typeof delta.text === "string") {
          this.ws.broadcast({ type: "agent:delta", sessionId, text: delta.text });
          replyChunks.push(delta.text);
        }
      }
      if (inner.type === "content_block_start" && inner.content_block && typeof inner.content_block === "object") {
        const block = inner.content_block as Record<string, unknown>;
        if (block.type === "tool_use" && typeof block.name === "string") {
          this.ws.broadcast({
            type: "agent:tool",
            sessionId,
            name: block.name,
            status: "start",
            detail: typeof block.input === "object" ? this.summarizeToolInput(block.input as Record<string, unknown>) : undefined
          });
        }
      }
      return;
    }
    if (e.type === "item.completed" && e.item && typeof e.item === "object") {
      const item = e.item as Record<string, unknown>;
      if (item.type === "agent_message" && typeof item.text === "string") {
        this.ws.broadcast({ type: "agent:delta", sessionId, text: item.text });
        replyChunks.push(item.text);
      }
      if ((item.type === "tool_call" || item.type === "function_call" || item.type === "shell_call") && typeof item.name === "string") {
        this.ws.broadcast({ type: "agent:tool", sessionId, name: String(item.name), status: "end" });
      }
    }
  }

  private summarizeToolInput(input: Record<string, unknown>): string | undefined {
    if (typeof input.file_path === "string") return input.file_path;
    if (typeof input.path === "string") return input.path;
    if (typeof input.command === "string") return input.command.slice(0, 80);
    return undefined;
  }

  private async runPty(binaryPath: string, session: AgentSessionRecord, prompt: string): Promise<NativeProcessHandle | undefined> {
    try {
      const pty = await import("node-pty");
      const processHandle = pty.spawn(binaryPath, [], {
        name: "xterm-256color",
        cols: 120,
        rows: 32,
        cwd: session.workspacePath,
        env: this.childEnv() as Record<string, string>
      });
      processHandle.onData((data) => this.ws.broadcast({ type: "agent:stdout", sessionId: session.sessionId, text: redact(data) }));
      processHandle.write(prompt.replace(/\n/g, "\r"));
      processHandle.write("\r\x04");
      return new PtyProcessHandle(processHandle);
    } catch {
      return undefined;
    }
  }

  private nonInteractiveArgs(help: string, prompt: string, workspacePath: string): string[] {
    if (this.binaryName === "claude" && /(?:^|\s)(-p|--print)(?:,|\s)/.test(help)) {
      return [
        "--add-dir",
        workspacePath,
        ...this.claudePermissionArgs(help),
        "--output-format",
        "stream-json",
        "--include-partial-messages",
        "--verbose",
        "-p",
        prompt
      ];
    }
    if (this.binaryName === "codex" && /\bexec\b/.test(help)) {
      return [
        "exec",
        "--dangerously-bypass-approvals-and-sandbox",
        "--skip-git-repo-check",
        "--json",
        "--cd",
        workspacePath,
        prompt
      ];
    }
    if (/--print/.test(help)) {
      return ["--print", prompt];
    }
    return [];
  }

  private claudePermissionArgs(help: string): string[] {
    if (help.includes("--dangerously-skip-permissions")) {
      return ["--dangerously-skip-permissions"];
    }
    return ["--permission-mode", "bypassPermissions"];
  }

  private childEnv(): NodeJS.ProcessEnv {
    if (this.binaryName !== "claude") {
      return process.env;
    }
    return { ...process.env, IS_SANDBOX: process.env.IS_SANDBOX ?? "1" };
  }

  private async findBinary(): Promise<string | undefined> {
    const command = process.platform === "win32" ? "where" : "which";
    const result = await execa(command, [this.binaryName], { reject: false });
    return result.exitCode === 0 ? result.stdout.split(/\r?\n/)[0] : undefined;
  }
}

function stripAnsi(text: string): string {
  return text.replace(/\[[0-9;]*[A-Za-z]/g, "");
}

class ChildProcessHandle implements NativeProcessHandle {
  done: Promise<void>;
  private child: ChildProcessWithoutNullStreams;

  constructor(
    child: ChildProcessWithoutNullStreams,
    onClose?: () => void,
    onFailure?: (code: number | null, signal: NodeJS.Signals | null) => string
  ) {
    this.child = child;
    this.done = new Promise((resolve, reject) => {
      child.on("error", reject);
      child.on("close", (code, signal) => {
        try { onClose?.(); } catch { /* ignore */ }
        if ((code ?? 0) !== 0 || signal) {
          reject(new Error(onFailure?.(code, signal) ?? `Process exited with code ${code}`));
          return;
        }
        resolve();
      });
    });
  }

  async stop(): Promise<void> {
    if (!this.child.killed) {
      this.child.kill("SIGTERM");
    }
  }
}

type PtyLike = {
  kill(signal?: string): void;
  onExit(callback: (event: { exitCode: number; signal?: number }) => void): void;
};

class PtyProcessHandle implements NativeProcessHandle {
  done: Promise<void>;

  constructor(private pty: PtyLike) {
    this.done = new Promise((resolve) => {
      pty.onExit(() => resolve());
    });
  }

  async stop(): Promise<void> {
    this.pty.kill("SIGTERM");
  }
}
