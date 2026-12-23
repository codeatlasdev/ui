---
"@codeatlasdev/ui": patch
---

`BarChart`, `LineChart`, `PieChart` and `RadarChart` take `label` and give their data to screen readers as a table. (#2674) The table holds the first 200 rows, and its caption says so.
