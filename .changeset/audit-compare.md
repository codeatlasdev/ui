---
"@codeatlasdev/ui": minor
---

`codeatlas-ui audit compare <a> <b> [--json]` (#1853): compares two audit runs (each a `--out` directory or its `report.json`) per rule and per scene (route, width and scheme), with the count in A, in B and the delta, the rules that fire more first. After an upgrade it tells the regressions from the debt that was already there, where `--baseline` matches findings element by element and breaks on any markup change. It exits 2 when a rule fires more in B, 0 when none does and 1 when a report cannot be read; `--json` prints `{ rules, scenes, regressed }`.
