import type { CompileProfileId } from "./project";

export type CompilerSettings = {
  compilerPath?: string;
  profile: CompileProfileId;
  autoCompileDebounceMs: number;
};

export type AppSettings = {
  compiler: CompilerSettings;
  allowSensitiveFilesForAgent: boolean;
};
