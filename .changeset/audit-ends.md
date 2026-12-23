---
"@codeatlasdev/ui": patch
---

`codeatlas-ui audit` ends when its Chrome does (#2758). Two runs side by side, five routes each, took every screenshot and then never ended nor wrote their report: they waited for Chrome's crash handler, which outlives it. An agent can audit groups of routes at once now.
