import type { LatexDiagnostic } from "@plume/shared";

export class LatexLogParser {
  parse(raw: string): LatexDiagnostic[] {
    const diagnostics: LatexDiagnostic[] = [];
    const lines = raw.split(/\r?\n/);
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index];
      const fileLine = line.match(/^(.+?\.(?:tex|bib|sty|cls)):(\d+):\s*(.+)$/);
      if (fileLine) {
        diagnostics.push({
          severity: /warning/i.test(fileLine[3]) ? "warning" : "error",
          filePath: fileLine[1].replace(/^\.\//, ""),
          line: Number(fileLine[2]),
          message: fileLine[3].trim(),
          raw: line
        });
        continue;
      }

      const refWarning = line.match(/^LaTeX Warning:\s+(Reference|Citation)\s+`([^']+)'.*(undefined|multiply defined)/i);
      if (refWarning) {
        diagnostics.push({
          severity: "warning",
          message: `${refWarning[1]} '${refWarning[2]}' ${refWarning[3]}.`,
          raw: line
        });
        continue;
      }

      const packageError = line.match(/^!\s+(.+?Error:?\s*.+)$/);
      if (packageError) {
        diagnostics.push({
          severity: "error",
          message: packageError[1].trim(),
          raw: `${line}\n${lines[index + 1] ?? ""}`.trim()
        });
        continue;
      }

      if (/^!\s+/.test(line)) {
        diagnostics.push({
          severity: "error",
          message: line.replace(/^!\s+/, "").trim(),
          raw: `${line}\n${lines[index + 1] ?? ""}`.trim()
        });
      }
    }
    return diagnostics;
  }
}
