---
name: latex-compile-fix
description: Fix LaTeX compilation errors in a local paper project using compile logs and minimal patches.
---

# LaTeX Compile Fix Skill

Use this skill when the user asks to fix LaTeX compile errors.

Procedure:
1. Read the latest compile log if available.
2. Identify the first fatal error and its source location.
3. Inspect the relevant .tex/.bib/.sty file.
4. Apply the smallest safe patch.
5. Preserve labels, citations, figures, and table references.
6. Re-run compilation if the environment allows it.
7. Repeat only if the next error is clearly related.
8. Summarize modified files and why the fix works.
