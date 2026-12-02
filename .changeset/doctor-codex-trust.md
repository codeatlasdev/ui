---
"@codeatlasdev/ui": minor
---

`codeatlas-ui doctor --agents` reports whether Codex trusts the project and each hook `init --agents codex` wrote. Codex skips untrusted project hooks (silently in `codex exec`) and does not load `.codex/config.toml` or `.codex/hooks.json` in an untrusted project; the doctor reads `$CODEX_HOME/config.toml` (default `~/.codex`) and warns with the fix (open codex in the project, run `/hooks`, trust the codeatlas-ui hooks), or says "trusted" without checking the stored hash. `init --agents codex` ends with the same fix.
