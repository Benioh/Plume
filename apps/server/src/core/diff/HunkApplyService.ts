import { applyPatch } from "diff";
import type { DiffHunk } from "@plume/shared";

export class HunkApplyService {
  apply(originalText: string, filePath: string, hunk: DiffHunk): string {
    const patch = [
      `Index: ${filePath}`,
      "===================================================================",
      `--- ${filePath}`,
      `+++ ${filePath}`,
      `@@ -${hunk.oldStart},${hunk.oldLines} +${hunk.newStart},${hunk.newLines} @@`,
      ...hunk.lines.map((line) => {
        const prefix = line.type === "add" ? "+" : line.type === "delete" ? "-" : " ";
        return `${prefix}${line.content}`;
      }),
      ""
    ].join("\n");
    const applied = applyPatch(originalText, patch, { fuzzFactor: 0 });
    if (applied === false) {
      throw new Error("The hunk no longer applies cleanly.");
    }
    return applied;
  }
}
