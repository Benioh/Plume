# Agent Runtime

Plume calls native Codex or Claude Code CLIs instead of reimplementing their agent logic.

The runtime flow is:

```text
formal project
  -> shadow workspace under .plume/sessions/
  -> native CLI cwd
  -> file diff
  -> patch review
  -> accept/reject writes
```

Runtime detection only returns availability and config presence. It does not expose config contents, API keys, or full private paths.
