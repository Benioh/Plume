---
name: generate-image
description: Generate raster images (logo, architecture diagram, cover art, illustration) from a text prompt and save them under figures/ in the current project. Use when the paper needs a figure/logo/cover image and the user has not provided a source asset.
---

# Generate Image Skill

Use this skill to produce PNG figures for an academic paper directly from a text prompt. The skill calls a hosted GPT image model and writes the result into `figures/` of the current project, where it can be referenced from LaTeX.

## When to use

- The user asks for a logo, cover image, hero illustration, or stylised diagram and there is no source asset yet.
- The paper needs a placeholder architecture / pipeline / overview figure that the user wants drafted before refining manually.
- The user explicitly says "draw / generate / make a picture / 生成一张图".

Do **not** use this skill when:

- The user already provided an image file or path — use that instead.
- The figure should be vector / publication-quality data plot — propose `tikz` / `pgfplots` / `matplotlib` instead.
- The user wants a likeness of a real person, a copyrighted character, or anything that violates content policy.

## How to invoke

Run from the project root (the agent's current working directory). The skill folder ships its own wrapper at `run.mjs`:

```bash
node "$SKILL_DIR/run.mjs" --name <slug> --size 1536x1024 -- "<detailed English prompt>"
```

Where `$SKILL_DIR` is this skill's folder (Codex resolves it automatically). On success, output appears at `figures/<slug>-01.png`. Subsequent calls with the same `--name` produce `-02.png`, `-03.png`, ...

### Flags

- `--name <slug>` (recommended): basename for the output file. Lowercase / dashes only; auto-sanitised.
- `--size WxH` (default `1536x1024`): valid values `1024x1024`, `1536x1024`, `1024x1536`.
- `--output-dir <path>` (default `figures` relative to cwd): override only when the project layout demands it.
- `--model <name>` (rarely needed): outer reasoning model.
- `--image-model <name>` (rarely needed): defaults to `gpt-image-2`.
- The prompt itself is the positional argument after `--`. Use detailed English prompts for best results.

### Reading credentials

The wrapper auto-reads `~/.codex/auth.json` (`OPENAI_API_KEY`) and `~/.codex/config.toml` (`base_url`, top-level `model`). Override with env vars `OPENAI_API_KEY`, `RESPONSES_URL`, `RESPONSES_URL_BASE`, `OUTER_MODEL`, `IMAGE_MODEL` if needed.

## Prompt-writing tips

- Lead with the concrete subject and composition: "a clean isometric diagram of a three-stage pipeline: encoder → planner → renderer, arrows left-to-right, soft pastel palette, white background".
- Specify medium ("flat vector illustration", "minimalist line-art logo", "cinematic photo"), aspect, and colour family.
- For diagrams: state which boxes / arrows / labels must appear; mention that text in the image will be approximate (the model is unreliable at exact captions — keep text minimal and add captions in LaTeX instead).
- Ban watermarks / extra text explicitly: append "no watermark, no extra text".

## After the file is generated

1. Reference it from LaTeX:
   ```latex
   \includegraphics[width=\linewidth]{figures/<slug>-01.png}
   ```
2. The new file appears as an addition in the Plume patch review; the user can accept or reject.
3. If multiple variants were produced, pick the best and prune the rest, or keep all and let the user choose.

## Troubleshooting

- "Missing API key" → check `~/.codex/auth.json` exists and has `OPENAI_API_KEY`.
- "Missing base URL" → check `~/.codex/config.toml` has a `[model_providers.<name>]` block with `base_url`.
- HTTP 4xx in stderr → most often a content-policy refusal; rephrase to remove names of real people / brands / copyrighted properties.
- HTTP 5xx → retry once; if persistent, try a smaller `--size`.
