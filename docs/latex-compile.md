# LaTeX Compile

Default compilation uses:

```bash
latexmk -pdf -synctex=1 -interaction=nonstopmode -file-line-error -outdir=.plume/build main.tex
```

The backend can also run `latexmk -xelatex`, `pdflatex`, `xelatex`, `lualatex`, or `tectonic`. Root-file detection checks project settings, `% !TEX root`, common root file names, and `\documentclass`.

Compile logs are parsed into editor diagnostics, and successful PDFs are served from `.plume/build/`.
