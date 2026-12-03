---
"@codeatlasdev/ui": patch
---

`tokens.json` no longer gives a token the comment of a neighbour: a comment describes only the declaration directly under it (not past a blank line, a section divider, or a trailing comment of the line above), so `--ca-action-hover` and `--ca-shadow-xs` stop carrying the text of unrelated tokens. The agent skill gains a generated `references/tokens.md` (every public token by group, light and dark value, what it is for), and its router states one rule: every value is a token.
