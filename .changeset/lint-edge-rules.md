---
"@codeatlasdev/ui": major
---

`codeatlas-ui lint` adds three edge rules (#1464): `own-edge` (a `border*`, `outline*` or `box-shadow` that reads `--ca-outline-*` directly: name the intent with `--ca-edge-boundary`, `--ca-edge-separator` or `--ca-edge-surface`), `outline-none` (an `outline` removed outside `:not(:focus-visible)`) and `edge-state` (`:hover` or `:active` changing a border or outline).

Migration: v5-lint-edge-rules
