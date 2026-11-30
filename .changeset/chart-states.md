---
"@codeatlasdev/ui": major
---

Charts (#1079): `loading` and "no data yet" states inside the chart's own box, so nothing moves when the data arrives. `Sparkline` draws a dashed placeholder (outline only, never a value) below `minPoints` (default 4) or when the series is all zero, with `emptyLabel` and `loading`; `LineChart` and `BarChart` take `empty`, `emptyLabel` and `loading`, and show the placeholder on their own when there are no points.

Migration: v5-sparkline-empty
