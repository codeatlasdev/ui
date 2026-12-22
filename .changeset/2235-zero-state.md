---
"@codeatlasdev/ui": minor
---

A chart with nothing yet is quiet and can hold the next step (#2235).

- `emptyState` snippet on `BarChart`, `LineChart`, `FunnelChart`, `TreemapChart`, `SankeyChart` and `CandlestickChart`: your own content in the chart's box, usually an `EmptyState` with a scene and an action. The box grows to hold it.
- The default empty chart is a baseline and a line of text ("No data yet", or `emptyLabel`), not dashed bars at the full height of the chart.
- An empty chart no longer loads ECharts: it is fetched when there is data on its way.
- New rule `zero-wall` (warning) in `codeatlas-ui audit`, `audit_screen` and the dev overlay: two or more numbers that all read zero beside an empty chart.
