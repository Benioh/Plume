declare module "diff" {
  export type StructuredPatchHunk = {
    oldStart: number;
    oldLines: number;
    newStart: number;
    newLines: number;
    lines: string[];
  };

  export type StructuredPatch = {
    oldFileName: string;
    newFileName: string;
    oldHeader?: string;
    newHeader?: string;
    hunks: StructuredPatchHunk[];
  };

  export function structuredPatch(
    oldFileName: string,
    newFileName: string,
    oldStr: string,
    newStr: string,
    oldHeader?: string,
    newHeader?: string,
    options?: { context?: number }
  ): StructuredPatch;

  export function applyPatch(source: string, patch: string, options?: { fuzzFactor?: number }): string | false;
}
