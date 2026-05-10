import { NativeCliRuntime } from "./NativeCliRuntime";
import type { WsHub } from "../../http/ws/wsServer";

export class CodexRuntime extends NativeCliRuntime {
  constructor(ws: WsHub) {
    super("codex", ws);
  }
}
