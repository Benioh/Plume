import { isSensitiveFile } from "../security";
import { shouldIgnoreForAgent } from "../files/IgnoreRules";

export class AgentPermissionService {
  canExpose(relativePath: string): boolean {
    return !isSensitiveFile(relativePath) && !shouldIgnoreForAgent(relativePath);
  }
}
