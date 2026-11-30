---
"@codeatlasdev/ui": major
---

`codeatlas-ui lint` (#1318): two new rules and a wider one. `gutter` reports `AppList`, `AppForm` or `AppSettings` inside a `PageShell` without `embedded` (the page gutter twice); `safe-area-top` reports a fixed bar on the top edge that never adds `--ca-safe-top`; `nested-surface` now also reports a `Card` anywhere inside a `Card` (through a wrapper, after other content), unless a page layout sits between.

Migration: v5-lint-layout-rules
