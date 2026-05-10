export type SectionNode = {
  level: number;
  title: string;
  filePath: string;
  line: number;
  children: SectionNode[];
};

export type LabelRef = {
  key: string;
  filePath: string;
  line: number;
};

export type CitationRef = {
  key: string;
  filePath: string;
  line: number;
};

export type IncludeRef = {
  target: string;
  filePath: string;
  line: number;
};

export type FigureRef = {
  filePath: string;
  line: number;
  imagePath?: string;
};

export type TableRef = {
  filePath: string;
  line: number;
};

export type PaperIssue = {
  severity: "warning" | "info";
  kind:
    | "missing-citation"
    | "uncited-bib-entry"
    | "duplicate-bib-key"
    | "missing-label"
    | "unused-label"
    | "duplicate-label";
  key: string;
  filePath?: string;
  line?: number;
  message: string;
};

export type PaperOutline = {
  sections: SectionNode[];
  labels: LabelRef[];
  citations: CitationRef[];
  includes: IncludeRef[];
  figures: FigureRef[];
  tables: TableRef[];
  issues: PaperIssue[];
};
