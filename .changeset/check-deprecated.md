---
"@codeatlasdev/ui": minor
---

`codeatlas-ui check` and the MCP `check_svelte` warn about a deprecated component of the library (`Row`, `GlassCard`, `GlassSurface`) with its replacement, as `deprecated-component` (#2520).

It reports and does not fail a run until 6.0; `--strict` fails on it now.

Migration: v5-new-rules-report-only
