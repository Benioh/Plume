# Architecture

Plume is a browser UI backed by a local Node.js server.

```text
React/Vite UI
  HTTP + WebSocket
Fastify local backend
  filesystem / latexmk / synctex / codex / claude
```

The browser never reads arbitrary local paths or executes tools directly. The backend owns project registration, path validation, compilation, SyncTeX calls, and native agent sessions.

Project files are accessed through relative paths only. The backend normalizes paths and validates them with `realpath` so symlink or `../` escapes are rejected.
