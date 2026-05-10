# Plume

English · [简体中文](README.zh-CN.md)

Local-first AI IDE for academic LaTeX paper writing.

Plume is a browser-based editor backed by a local Node.js server. It edits your
LaTeX project directly on disk, compiles with your local TeX toolchain, and
runs Codex / Claude Code as long-lived AI co-authors that propose patches you
can review hunk-by-hunk before they touch the formal project.

## Highlights

- **Local-first.** No cloud compile, no hosted project storage. Sources never
  leave your machine; the browser only talks to your local backend.
- **Real LaTeX toolchain.** `latexmk`, `xelatex`, `pdflatex`, `lualatex`, or
  `tectonic`. SyncTeX source ↔ PDF jump out of the box.
- **AI co-author, not autocomplete.** The agent works in a shadow workspace
  under `.plume/sessions/`. Edits surface as a reviewable diff; the formal
  project only changes after you accept.
- **Multiple agents in parallel.** Tab-style conversations let you run several
  Codex / Claude / fallback-API sessions side-by-side without crosstalk.
- **Pluggable skills.** Drop-in skill folders for both Codex and Claude (paper
  polish, citation audit, LaTeX compile fix, image generation).
- **Eye-friendly.** Three-column Overleaf-like layout with a light,
  low-saturation theme.

## Requirements

- Node.js 22+
- pnpm via Corepack (bundled with recent Node.js)
- A local LaTeX toolchain — TeX Live, MacTeX, MiKTeX, or Tectonic
- *(optional)* [Codex CLI](https://github.com/openai/codex)
- *(optional)* [Claude Code CLI](https://docs.claude.com/en/docs/claude-code/overview)

If neither CLI is installed, Plume falls back to a configurable HTTP API
(OpenAI-compatible or Anthropic-compatible).

## Installing a LaTeX toolchain

Plume only orchestrates compilation — it does not bundle a TeX distribution.
Pick one of the following depending on your OS. After installing, run
`latexmk --version` (or `tectonic --version`) to confirm it is on `PATH`.

### macOS

```bash
# Full distribution (~5 GB; everything most papers need)
brew install --cask mactex-no-gui

# Or BasicTeX (~100 MB) and add packages on demand
brew install --cask basictex
sudo tlmgr update --self
sudo tlmgr install latexmk collection-fontsrecommended
```

### Ubuntu / Debian

```bash
# Slim, recommended for most users
sudo apt install texlive-latex-extra texlive-xetex texlive-fonts-recommended \
                 texlive-bibtex-extra biber latexmk

# Or the full distribution (~4 GB)
sudo apt install texlive-full
```

### Arch / Manjaro

```bash
sudo pacman -S texlive-most texlive-lang biber
```

### Windows

- [TeX Live](https://tug.org/texlive/) — official, cross-platform, recommended.
- [MiKTeX](https://miktex.org/download) — installs missing packages on demand.

After installing, restart your shell so `latexmk.exe` is on `PATH`.

### Tectonic (cross-platform, no full TeX install)

[Tectonic](https://tectonic-typesetting.github.io) is a self-contained engine
that fetches packages on first use — handy if you do not want a multi-GB TeX
distribution:

```bash
# macOS
brew install tectonic
# Linux / WSL
cargo install tectonic
# or grab a release binary from https://github.com/tectonic-typesetting/tectonic/releases
```

In Plume's project settings, switch the compile profile to **Tectonic**.

### Chinese papers

For Chinese typesetting (`ctexart`, `xeCJK`, etc.) install the language pack:

```bash
# Debian / Ubuntu
sudo apt install texlive-lang-chinese
# Arch
sudo pacman -S texlive-lang-chinese
# TeX Live (any OS)
tlmgr install ctex xeCJK fandol
```

Compile Chinese sources with the **XeLaTeX** profile (Plume sets this
automatically when it detects `\documentclass{ctexart}` or similar).

## Quick start

```bash
git clone <your-fork-url> plume
cd plume
./start.sh
```

The first run installs dependencies via Corepack + pnpm and starts both
processes:

- Web UI:    http://127.0.0.1:5173
- Backend:   http://127.0.0.1:43210

`./start.sh stop` / `./start.sh restart` / `./start.sh status` are also
available.

### Manual startup

```bash
corepack enable
corepack prepare pnpm@9.15.4 --activate
pnpm install
pnpm dev:all
```

## Using Plume

1. Open or create a project from the welcome screen. Plume only registers the
   path you point it at; nothing else on disk is exposed.
2. Edit `.tex` / `.bib` / asset files in the center pane. Save with
   `⌘S` / `Ctrl+S`. Compile with `⌘B` / `Ctrl+B`.
3. Open the AI drawer on the right. Click `+` to start a conversation, pick a
   runtime (Codex / Claude / Fallback), and send a request.
4. The agent runs in a sandboxed shadow workspace and emits a diff. Review per
   file or per hunk; only accepted hunks land in your real project.
5. Run multiple AI tabs in parallel for different parts of the paper — they do
   not share state.

## Configuration

### Codex / Claude Code

Plume invokes whichever CLI you have installed. Configure them as you normally
would (`~/.codex/` for Codex, `~/.claude/` for Claude Code). Plume only reads
*availability and presence of config* — it never sends API keys or config
contents to the browser.

### Fallback API

If you do not have a native CLI, choose **Fallback** in the runtime selector
and supply:

- Provider type — `openai-compatible` or `anthropic-compatible`
- Base URL (e.g. `https://api.openai.com/v1`)
- Model
- API key

The fallback config is per-conversation; it lives only in the running browser
tab and is not written to disk.

## Skills

The `skills/` folder ships skill definitions for both Codex and Claude. Each
skill is a self-contained directory; symlink it once per runtime so the agent
discovers it:

```bash
# Codex
mkdir -p ~/.codex/skills
for s in skills/codex/*; do
  ln -sfn "$PWD/$s" "$HOME/.codex/skills/$(basename "$s")"
done

# Claude Code
mkdir -p ~/.claude/skills
for s in skills/claude/*; do
  ln -sfn "$PWD/$s" "$HOME/.claude/skills/$(basename "$s")"
done
```

Bundled skills:

| Skill                | Purpose                                                              |
| -------------------- | -------------------------------------------------------------------- |
| `paper-polish`       | Improve academic writing while preserving LaTeX structure / claims.  |
| `citation-audit`     | Cross-check `\cite{}` keys against `.bib`, flag missing entries.     |
| `latex-compile-fix`  | Diagnose compile errors and propose minimal fixes.                   |
| `generate-image`     | Generate figures / logos via the GPT image API into `figures/`.      |

`generate-image` reads the API key from `~/.codex/auth.json` and the base URL
from `~/.codex/config.toml`; no extra environment variables are required.

## Project layout

```
apps/
  server/   Fastify backend: filesystem, compile, SyncTeX, agent sessions
  web/      React + Vite UI
packages/
  shared/   Cross-cutting types and protocol definitions
skills/
  codex/    Skill folders for Codex CLI
  claude/   Skill folders for Claude Code CLI
docs/
  architecture.md, agent-runtime.md, latex-compile.md, ui-design.md
examples/
  simple-paper, ctex-paper
```

## Development

```bash
pnpm -r typecheck     # all packages
pnpm -r test          # unit tests
pnpm -r build         # production build
```

The web UI runs on port `5173` and proxies `/api` and `/ws` to the backend on
`43210` via Vite. Compilation always runs locally and writes artifacts under
`.plume/build/`. Agent sessions live under `.plume/sessions/<session>/workspace`
and never touch the formal project until a patch is accepted.

For more depth see:

- [docs/architecture.md](docs/architecture.md) — process / data-flow overview
- [docs/agent-runtime.md](docs/agent-runtime.md) — how the AI sessions work
- [docs/latex-compile.md](docs/latex-compile.md) — compile profiles and roots
- [docs/ui-design.md](docs/ui-design.md) — theme tokens and layout

## Security model

- Path validation via `realpath`; the backend rejects symlink / `..` escapes.
- The browser never sees absolute filesystem paths it did not provide.
- API keys and CLI config files are only consulted server-side and are never
  serialized into HTTP responses.

## Contributing

Pull requests welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for the workflow.

## License

Apache License 2.0 — see [LICENSE](LICENSE).
