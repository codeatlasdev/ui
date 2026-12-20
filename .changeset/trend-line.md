---
"@codeatlasdev/ui": minor
---

`TrendLine`: a sparkline as one inline SVG, from the root entry (#1889). A KPI trend no longer costs the `echarts` peer and its chunk of several hundred kilobytes.
- It follows the same rules as the charts `Sparkline`: a `null` breaks the line, a lone value is a dot, zeros are a flat line, and fewer than `minPoints` values is "no data yet". The `trend` colours are the same too.
- Its accessible name gives the range and the last value.
- The two share one module, so they cannot drift apart.

`KpiCard`'s docs point the `chart` snippet to it, and the charts `Sparkline` stays for a line that needs a tooltip.
