import type { ServerEvent } from "@plume/shared";
import type WebSocket from "ws";
import { redact } from "../../logger";

export class WsHub {
  private clients = new Set<WebSocket>();

  add(client: WebSocket): void {
    this.clients.add(client);
    client.on("close", () => this.clients.delete(client));
  }

  broadcast(event: ServerEvent): void {
    const payload = redact(JSON.stringify(event));
    for (const client of this.clients) {
      if (client.readyState === client.OPEN) {
        client.send(payload);
      }
    }
  }
}
