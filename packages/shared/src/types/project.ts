export type ProjectId = string;

export type CompileProfileId =
  | "pdflatex"
  | "xelatex"
  | "lualatex"
  | "latexmk-pdf"
  | "latexmk-xelatex"
  | "tectonic";

export type ProjectMetadata = {
  version: 1;
  name: string;
  rootFile: string;
  compileProfile: CompileProfileId;
  autoCompile: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ProjectSummary = {
  id: ProjectId;
  name: string;
  rootFile: string;
  compileProfile: CompileProfileId;
  autoCompile: boolean;
  displayPath: string;
  createdAt: string;
  updatedAt: string;
  lastOpenedAt?: string;
};

export type CreateProjectInput = {
  name: string;
  parentPath: string;
  template?: "basic-latex";
};

export type OpenPathInput = {
  path: string;
  name?: string;
};

export type UpdateProjectSettingsInput = Partial<
  Pick<ProjectMetadata, "rootFile" | "compileProfile" | "autoCompile">
>;
