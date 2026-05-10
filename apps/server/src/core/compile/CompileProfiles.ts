import type { CompileProfile, CompileProfileId } from "@plume/shared";

export function buildCompileProfile(profile: CompileProfileId, rootFile: string): CompileProfile {
  switch (profile) {
    case "pdflatex":
      return {
        id: profile,
        label: "pdfLaTeX",
        command: "pdflatex",
        args: ["-synctex=1", "-interaction=nonstopmode", "-file-line-error", "-output-directory=.plume/build", rootFile]
      };
    case "xelatex":
      return {
        id: profile,
        label: "XeLaTeX",
        command: "xelatex",
        args: ["-synctex=1", "-interaction=nonstopmode", "-file-line-error", "-output-directory=.plume/build", rootFile]
      };
    case "lualatex":
      return {
        id: profile,
        label: "LuaLaTeX",
        command: "lualatex",
        args: ["-synctex=1", "-interaction=nonstopmode", "-file-line-error", "-output-directory=.plume/build", rootFile]
      };
    case "latexmk-xelatex":
      return {
        id: profile,
        label: "latexmk XeLaTeX",
        command: "latexmk",
        args: ["-xelatex", "-synctex=1", "-interaction=nonstopmode", "-file-line-error", "-outdir=.plume/build", rootFile]
      };
    case "tectonic":
      return {
        id: profile,
        label: "Tectonic",
        command: "tectonic",
        args: ["--synctex", "--outdir", ".plume/build", rootFile]
      };
    case "latexmk-pdf":
    default:
      return {
        id: "latexmk-pdf",
        label: "latexmk PDF",
        command: "latexmk",
        args: ["-pdf", "-synctex=1", "-interaction=nonstopmode", "-file-line-error", "-outdir=.plume/build", rootFile]
      };
  }
}

export function inferCompileProfile(rootContent: string, fallback: CompileProfileId): CompileProfileId {
  const programMatch = rootContent.match(/^\s*%\s*!TEX\s+program\s*=\s*(xelatex|lualatex|pdflatex)\s*$/im);
  if (programMatch?.[1] === "xelatex") {
    return "latexmk-xelatex";
  }
  if (programMatch?.[1] === "lualatex") {
    return "lualatex";
  }
  if (programMatch?.[1] === "pdflatex") {
    return "latexmk-pdf";
  }
  if (/\\usepackage(?:\[[^\]]*])?\{(?:ctex|xeCJK|fontspec)}/.test(rootContent) || /\\documentclass(?:\[[^\]]*])?\{ctex/.test(rootContent)) {
    return "latexmk-xelatex";
  }
  if (/\\documentclass(?:\[[^\]]*])?\{(?:sjtuthesis|thuthesis|ucasthesis|ustcthesis|hithesis|nudtpaper|whuthesis|fduthesis)\b/.test(rootContent)) {
    return "latexmk-xelatex";
  }
  if (/[㐀-鿿豈-﫿＀-￯]/.test(rootContent)) {
    return "latexmk-xelatex";
  }
  return fallback;
}
