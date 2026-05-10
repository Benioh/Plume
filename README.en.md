# Plume

> Write papers like you write code — a local-first AI IDE for academic writing.

English | [简体中文](README.md)

Plume is a browser IDE that runs entirely on your own machine, built for
academic paper writing. It treats Codex / Claude Code as **long-lived AI
co-authors** — not single-line autocomplete, but real agents that rewrite
sections across files, fix compile errors, generate figures, audit citations.
**Every change arrives as a patch you review hunk-by-hunk before it touches the
formal project.**

If you've written a paper, you know the pain: you need to drop in an
architecture diagram halfway through a section and TikZ is melting your brain;
the AI rewrote a paragraph and overwrote the version you wanted; you asked
about citations and it silently re-captioned your figures. Plume is built for
those moments.

---

## Why Plume

### AI as a co-author, not autopilot

- **Shadow workspace.** Agents always write into
  `.plume/sessions/<session>/workspace`; the formal project is never touched
  directly. What you see when they're done is a diff, not an overwrite.
- **Hunk-level review.** Accept per file, per hunk, or reject everything.
  Bad rewrite? Just reject — no need for ctrl-Z gymnastics.
- **Multiple agents in parallel.** A browser-style tab strip on top: run a
  Codex tab on "polish chapter 3", a Claude tab on "fix compile errors", a
  Fallback-API tab on "audit citations" — three sessions, fully isolated, no
  crosstalk, no freeze.
- **Take over anytime.** Hit `Stop` if the agent loses the plot, fix two
  lines yourself, send another message.

### Generate figures end-to-end

One of the worst parts of writing a paper is the figures — TikZ is too slow,
PowerPoint screenshots are ugly, Visio doesn't run on Mac. Plume ships a
**GPT Image 2** generation skill:

- Tell the agent "draw me a system overview diagram, three modules left to
  right, arrows between them, clean line art, white background." It writes
  a PNG straight into your project's `figures/` folder.
- Logos, covers, icons, flowcharts, conceptual diagrams — all fair game.
- The new file shows up in patch review; accept it and it lands in the
  project. One `\includegraphics{figures/...}` later you're done.
- Auth and base URL are pulled from `~/.codex/auth.json` +
  `~/.codex/config.toml` automatically — no extra env vars to wire up.

> Image quality is bounded by the model. For complex experimental figures,
> describe axes / modules / arrows in detail, let the agent draft, then touch
> up in your editor of choice.

### Local-first, data stays put

- **No cloud compile.** Sources, PDF, `.bib`, unpublished experiment data —
  all stay on your machine.
- **Real LaTeX toolchain.** `latexmk`, `xelatex`, `pdflatex`, `lualatex`,
  `tectonic` — your pick. SyncTeX both directions, out of the box.
- **API keys never reach the browser.** Codex / Claude Code config files are
  consulted server-side only.

### A pleasant place to write

- Three-pane Overleaf-style layout: file tree + outline on the left, editor in
  the middle, PDF preview on the right.
- Light, low-saturation theme that holds up over long sessions.
- Command palette, keybindings, fuzzy file open.
- Compile errors land directly on the gutter at the right line — no
  log-scrolling required.

---

## Requirements

- Node.js 22+
- pnpm via Corepack (bundled with recent Node.js)
- A local LaTeX toolchain — TeX Live / MacTeX / MiKTeX / Tectonic
- *(optional, recommended)* [Codex CLI](https://github.com/openai/codex)
- *(optional, recommended)* [Claude Code CLI](https://docs.claude.com/en/docs/claude-code/overview)

If you have neither CLI, choose **Fallback** in the runtime selector and point
it at any OpenAI-compatible or Anthropic-compatible endpoint.

## Quick start

```bash
git clone <your-fork-url> plume
cd plume
./start.sh
```

First run installs deps via Corepack + pnpm and brings up:

- Web UI:  `http://127.0.0.1:5173`
- Backend: `http://127.0.0.1:43210`

`./start.sh stop` / `restart` / `status` are also available.

### Manual startup

```bash
corepack enable
corepack prepare pnpm@9.15.4 --activate
pnpm install
pnpm dev:all
```

---

## Workflow

### One full collaboration loop

1. Open or create a project from the welcome screen. Plume only sees the
   directory you point it at.
2. Edit in the center pane. Save with `⌘S` / `Ctrl+S`, compile with
   `⌘B` / `Ctrl+B`.
3. Open the AI drawer on the right, click `+`, pick a runtime
   (Codex / Claude / Fallback), and start a conversation.
4. Send a request, e.g.:
   - *"Tighten section 2, drop redundant transitions, keep all `\cite`s."*
   - *"Find the compile error in main.tex and propose a minimal fix."*
   - *"Generate a logo named `plumelogo` and put it in figures/."*
5. The agent finishes, a diff appears. Accept per file or per hunk; reject
   what you don't like.
6. Want to run another task in parallel? `+` again, pick a different runtime,
   they don't share state.

### Generating figures

Symlink `skills/codex/generate-image` into `~/.codex/skills/` (see the
*Skills* section), then ask the agent:

> "I need a system overview figure with three modules — *Data ingestion* on
> the left, *Inference engine* in the middle, *Policy output* on the right,
> arrows between them, clean line art, white background, filename `overview`."

A few seconds later, `figures/overview-01.png` shows up in patch review.
Reference it from LaTeX:

```latex
\includegraphics[width=\linewidth]{figures/overview-01.png}
```

If it's not what you wanted, ask for another variant or reject and retry.

---

## Configuration

### Codex / Claude Code

Configure them as you normally would (`~/.codex/`, `~/.claude/`). The Plume
backend only checks *"installed?"* and *"config present?"* — it never returns
config contents or API keys to the browser.

### Fallback API

Pick **Fallback** in the runtime selector and fill in:

| Field | Notes |
| --- | --- |
| Provider type | `openai-compatible` or `anthropic-compatible` |
| Base URL | e.g. `https://api.openai.com/v1` |
| Model | e.g. `gpt-4o-mini` |
| API key | your key |

Fallback config is per-conversation and lives only in the browser tab.

---

## Skills

`skills/` ships symmetric skill folders for Codex and Claude. One symlink per
runtime and the CLI discovers them automatically:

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

| Skill | Purpose |
| --- | --- |
| `paper-polish` | Improve academic writing while preserving LaTeX structure and citation keys. |
| `citation-audit` | Check `\cite{}` keys against `.bib`, flag missing or orphan entries. |
| `latex-compile-fix` | Read compile errors and propose minimal fixes. |
| `generate-image` | Call GPT Image 2 to generate PNG figures into `figures/`. |

---

## Project layout

```
apps/
  server/       Fastify backend: filesystem, compile, SyncTeX, agent sessions
  web/          React + Vite UI
packages/
  shared/       Cross-cutting types and protocol
skills/
  codex/        Skill folders for Codex CLI
  claude/       Skill folders for Claude Code CLI
docs/
  architecture.md, agent-runtime.md, latex-compile.md, ui-design.md
examples/
  simple-paper, ctex-paper
```

## Development

```bash
pnpm -r typecheck   # type check
pnpm -r test        # unit tests
pnpm -r build       # production build
```

Design docs:

- [docs/architecture.md](docs/architecture.md) — process and data flow
- [docs/agent-runtime.md](docs/agent-runtime.md) — how agent sessions work
- [docs/latex-compile.md](docs/latex-compile.md) — compile profiles and roots
- [docs/ui-design.md](docs/ui-design.md) — theme tokens and layout

## Security model

- Path validation via `realpath`; symlink escapes and `..` traversal are
  rejected.
- The browser never sees absolute filesystem paths it didn't provide itself.
- API keys and CLI config files are read server-side only and are never
  serialized into HTTP responses.

## Contributing

PRs welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[Apache License 2.0](LICENSE).
