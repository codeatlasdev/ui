---
"@codeatlasdev/ui": minor
---

`audit` has three new rules: `stuck-loading`, `request-loop` and `pane-gutter` (content glued to its pane on a wide screen). A screen that passed may have findings now (#2818, #2607).

They report and do not fail a run until 6.0; `--strict` fails on them now.

Migration: v5-new-rules-report-only
