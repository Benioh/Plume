import type { ServerEvent } from "@plume/shared";
import { toast } from "../components/ui";

const BACKOFFS = [1000, 2000, 4000, 8000, 16000, 30000];

function buildUrl(): string {
  const protocol = location.protocol === "https:" ? "wss:" : "ws:";
  const match = location.pathname.match(/^(.*\/proxy\/5173)(?:\/.*)?$/);
  const base = match?.[1] ?? "";
  return `${protocol}//${location.host}${base}/ws`;
}

export function connectEvents(onEvent: (event: ServerEvent) => void): () => void {
  let socket: WebSocket | null = null;
  let cancelled = false;
  let attempt = 0;
  let pingTimer: number | undefined;
  let reconnectTimer: number | undefined;
  let disconnectToastId: string | undefined;
  let everConnected = false;

  const clearTimers = () => {
    if (pingTimer !== undefined) {
      window.clearInterval(pingTimer);
      pingTimer = undefined;
    }
    if (reconnectTimer !== undefined) {
      window.clearTimeout(reconnectTimer);
      reconnectTimer = undefined;
    }
  };

  const connect = () => {
    if (cancelled) return;
    try {
      socket = new WebSocket(buildUrl());
    } catch {
      scheduleReconnect();
      return;
    }
    socket.addEventListener("open", () => {
      attempt = 0;
      everConnected = true;
      if (disconnectToastId) {
        toast.dismiss(disconnectToastId);
        toast.success("Reconnected", { duration: 1500 });
        disconnectToastId = undefined;
      }
      pingTimer = window.setInterval(() => {
        if (socket?.readyState === WebSocket.OPEN) {
          try { socket.send("ping"); } catch { /* noop */ }
        }
      }, 30000);
    });
    socket.addEventListener("message", (message) => {
      const data = String(message.data);
      if (data === "pong") return;
      try {
        const parsed = JSON.parse(data) as ServerEvent;
        onEvent(parsed);
      } catch {
        /* ignore malformed payloads */
      }
    });
    socket.addEventListener("close", () => {
      clearTimers();
      if (cancelled) return;
      if (everConnected && !disconnectToastId) {
        disconnectToastId = toast.warning("Disconnected from server. Reconnecting…", { duration: 0, id: "ws-disconnect" });
      }
      scheduleReconnect();
    });
    socket.addEventListener("error", () => {
      socket?.close();
    });
  };

  const scheduleReconnect = () => {
    const delay = BACKOFFS[Math.min(attempt, BACKOFFS.length - 1)];
    attempt += 1;
    reconnectTimer = window.setTimeout(connect, delay);
  };

  connect();

  return () => {
    cancelled = true;
    clearTimers();
    if (disconnectToastId) toast.dismiss(disconnectToastId);
    socket?.close();
  };
}
