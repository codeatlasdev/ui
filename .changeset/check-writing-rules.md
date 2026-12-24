---
"@codeatlasdev/ui": minor
---

`check` has six new rules: `unnamed-control`, `icon-child`, `unsafe-key`, `hand-format`, `fetch-in-effect` and `mutate-in-effect`. A screen that passed may have findings now; `unsafe-key` and `hand-format` never fail the run. Turn one off in `ui-guard.config.json` (#2837, #2838, #2543, #2505, #2818).

New rules report and do not fail a run until 6.0; `--strict` fails on them now.

Behaviour change: new findings.

Migration: v5-new-rules-report-only
