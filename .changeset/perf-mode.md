---
"@codeatlasdev/ui": minor
---

Performance mode (#665): `data-ca-perf="low"` on `<html>` removes every `backdrop-filter` of the kit (surfaces, blur layers, the modal scrim, the chart tooltip), makes fills opaque and flattens large shadows. `performance: "auto" | "high" | "low"` in the theme resolves it in the init script before first paint; `auto` uses `lowPerformance` (reduced transparency or data, data saver, 2G, 2 cores or 2 GB or fewer, WebKitGTK) and also drops blur while the page holds `data-ca-live-media`. The `perf` store (`mode`, `preference`, `deviceLow`, `set`, `init`) persists the choice; `data-ca-perf-safe` keeps a subtree unblurred. A theme without `performance` is unchanged.
