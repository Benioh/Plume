# Contributing to Plume

Thanks for your interest in improving Plume. This guide covers the basics —
how to get a working dev environment, what we expect from a pull request, and
where to ask questions.

## Development setup

Plume is a pnpm workspace with three packages:

- `apps/server` — Fastify backend
- `apps/web` — React + Vite UI
- `packages/shared` — cross-cutting types

```bash
corepack enable
corepack prepare pnpm@9.15.4 --activate
pnpm install
./start.sh         # backend + web in one process tree
```

Useful commands:

```bash
pnpm -r typecheck   # all packages
pnpm -r test        # unit tests
pnpm -r lint        # lint
pnpm -r build       # production build
```

## Code style

- TypeScript everywhere; no `any` unless justified.
- Keep changes scoped — prefer small, reviewable PRs over large refactors.
- Don't introduce new dependencies without a clear reason; the surface area
  matters for a tool users run on their own machines.
- Match existing patterns in the file you're editing rather than introducing a
  new one in isolation.

## Tests

- Server-side logic that touches the filesystem, security, or compile flow
  should ship with a unit test in `apps/server/src/tests/`.
- UI changes don't require tests unless they encode non-trivial logic in a
  store or hook.
- Always run `pnpm -r typecheck` before opening a PR.

## Commits and pull requests

- One concern per PR. If a refactor is needed for a feature, land the refactor
  separately when it's reasonable.
- Write commit messages in the imperative mood, e.g. *"Fix synctex inverse
  search on Windows paths"*.
- In the PR description, include:
  - the problem and why this change addresses it
  - any user-visible changes (screenshots help for UI)
  - testing notes — what you ran, what you didn't

## Reporting bugs / requesting features

Please open a GitHub issue with:

- OS, Node version, pnpm version
- LaTeX toolchain (`latexmk --version` or equivalent)
- Whether you're using the Codex CLI, Claude Code CLI, or fallback API
- Minimal reproduction steps and expected vs. actual behavior

## Security

If you find a security issue (path traversal, command injection, secrets
leakage to the browser, etc.), please **do not** open a public issue. Email
the maintainers privately so we can patch before disclosure.

## License

By contributing, you agree that your contributions will be licensed under the
[Apache License 2.0](LICENSE).
