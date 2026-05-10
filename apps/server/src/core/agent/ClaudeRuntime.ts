import { NativeCliRuntime } from "./NativeCliRuntime";
import type { WsHub } from "../../http/ws/wsServer";

export class ClaudeRuntime extends NativeCliRuntime {
  constructor(ws: WsHub) {
    super("claude", ws);
  }
}
