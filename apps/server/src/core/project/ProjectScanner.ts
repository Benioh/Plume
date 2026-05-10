import fs from "node:fs/promises";
import path from "node:path";
import type { CitationRef, IncludeRef, LabelRef, PaperIssue, PaperOutline, SectionNode } from "@plume/shared";
import { isIgnoredProjectPath } from "../security";

async function walk(root: string, dir = ""): Promise<string[]> {
  const entries = await fs.readdir(path.join(root, dir), { withFileTypes: true });
  const out: string[] = [];
  for (const entry of entries) {
    const rel = dir ? `${dir}/${entry.name}` : entry.name;
    if (isIgnoredProjectPath(rel)) {
      continue;
    }
    if (entry.isDirectory()) {
      out.push(...(await walk(root, rel)));
    } else if (entry.isFile() && (entry.name.endsWith(".tex") || entry.name.endsWith(".bib"))) {
      out.push(rel);
    }
  }
  return out.sort();
}

function pushSection(rootSections: SectionNode[], stack: SectionNode[], node: SectionNode): void {
  while (stack.length && stack[stack.length - 1].level >= node.level) {
    stack.pop();
  }
  if (!stack.length) {
    rootSections.push(node);
  } else {
    stack[stack.length - 1].children.push(node);
  }
  stack.push(node);
}

export class ProjectScanner {
  async scan(projectRoot: string): Promise<PaperOutline> {
    const files = await walk(projectRoot);
    const sections: SectionNode[] = [];
    const labels: LabelRef[] = [];
    const refs: LabelRef[] = [];
    const citations: CitationRef[] = [];
    const includes: IncludeRef[] = [];
    const figures: PaperOutline["figures"] = [];
    const tables: PaperOutline["tables"] = [];
    const bibKeys: LabelRef[] = [];
    const stack: SectionNode[] = [];

    for (const rel of files) {
      const content = await fs.readFile(path.join(projectRoot, rel), "utf8");
      const lines = content.split(/\r?\n/);
      lines.forEach((line, index) => {
        const lineNo = index + 1;
        for (const match of line.matchAll(/\\(part|chapter|section|subsection|subsubsection|paragraph)\*?(?:\[[^\]]*])?\{([^}]*)}/g)) {
          const level = ["part", "chapter", "section", "subsection", "subsubsection", "paragraph"].indexOf(match[1]) + 1;
          pushSection(sections, stack, { level, title: match[2], filePath: rel, line: lineNo, children: [] });
        }
        for (const match of line.matchAll(/\\label\{([^}]+)}/g)) {
          labels.push({ key: match[1], filePath: rel, line: lineNo });
        }
        for (const match of line.matchAll(/\\(?:ref|autoref|cref)\{([^}]+)}/g)) {
          for (const key of match[1].split(",").map((value) => value.trim()).filter(Boolean)) {
            refs.push({ key, filePath: rel, line: lineNo });
          }
        }
        for (const match of line.matchAll(/\\(?:cite|citep|citet|parencite|textcite)(?:\[[^\]]*])*\{([^}]+)}/g)) {
          for (const key of match[1].split(",").map((value) => value.trim()).filter(Boolean)) {
            citations.push({ key, filePath: rel, line: lineNo });
          }
        }
        for (const match of line.matchAll(/\\(?:input|include)\{([^}]+)}/g)) {
          includes.push({ target: match[1], filePath: rel, line: lineNo });
        }
        const graphics = line.match(/\\includegraphics(?:\[[^\]]*])?\{([^}]+)}/);
        if (graphics) {
          figures.push({ filePath: rel, line: lineNo, imagePath: graphics[1] });
        }
        if (/\\begin\{figure}/.test(line)) {
          figures.push({ filePath: rel, line: lineNo });
        }
        if (/\\begin\{table}/.test(line)) {
          tables.push({ filePath: rel, line: lineNo });
        }
        if (rel.endsWith(".bib")) {
          const bibMatch = line.match(/@\w+\s*\{\s*([^,\s]+)\s*,/);
          if (bibMatch) {
            bibKeys.push({ key: bibMatch[1], filePath: rel, line: lineNo });
          }
        }
      });
    }

    return { sections, labels, citations, includes, figures, tables, issues: this.buildIssues(labels, refs, citations, bibKeys) };
  }

  private buildIssues(labels: LabelRef[], refs: LabelRef[], citations: CitationRef[], bibKeys: LabelRef[]): PaperIssue[] {
    const issues: PaperIssue[] = [];
    const labelMap = groupBy(labels);
    const refKeys = new Set(refs.map((ref) => ref.key));
    const bibMap = groupBy(bibKeys);
    const citationKeys = new Set(citations.map((citation) => citation.key));

    for (const ref of refs) {
      if (!labelMap.has(ref.key)) {
        issues.push({ severity: "warning", kind: "missing-label", key: ref.key, filePath: ref.filePath, line: ref.line, message: `Referenced label '${ref.key}' is missing.` });
      }
    }
    for (const label of labels) {
      if (!refKeys.has(label.key)) {
        issues.push({ severity: "info", kind: "unused-label", key: label.key, filePath: label.filePath, line: label.line, message: `Label '${label.key}' is never referenced.` });
      }
    }
    for (const [key, occurrences] of labelMap) {
      if (occurrences.length > 1) {
        issues.push({ severity: "warning", kind: "duplicate-label", key, filePath: occurrences[0].filePath, line: occurrences[0].line, message: `Label '${key}' is duplicated.` });
      }
    }
    for (const citation of citations) {
      if (!bibMap.has(citation.key)) {
        issues.push({ severity: "warning", kind: "missing-citation", key: citation.key, filePath: citation.filePath, line: citation.line, message: `Citation '${citation.key}' is missing from BibTeX files.` });
      }
    }
    for (const bib of bibKeys) {
      if (!citationKeys.has(bib.key)) {
        issues.push({ severity: "info", kind: "uncited-bib-entry", key: bib.key, filePath: bib.filePath, line: bib.line, message: `BibTeX entry '${bib.key}' is never cited.` });
      }
    }
    for (const [key, occurrences] of bibMap) {
      if (occurrences.length > 1) {
        issues.push({ severity: "warning", kind: "duplicate-bib-key", key, filePath: occurrences[0].filePath, line: occurrences[0].line, message: `BibTeX key '${key}' is duplicated.` });
      }
    }
    return issues;
  }
}

function groupBy<T extends { key: string }>(items: T[]): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const existing = map.get(item.key) ?? [];
    existing.push(item);
    map.set(item.key, existing);
  }
  return map;
}
