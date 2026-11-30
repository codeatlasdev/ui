---
"@codeatlasdev/ui": minor
---

Chart colours (#1129): every series reads at least 3:1 on the card (a palette colour that does not, such as amber on a light card, is darkened for that theme, hue kept). New in `@codeatlasdev/ui/charts`: `assignChartColors` (one colour per category across charts, `Other` keys share `--ca-chart-other`), `chartScale` (sequential and colour-blind-safe diverging steps) and `chartPalette`. New tokens `--ca-chart-other`, `--ca-chart-positive`, `--ca-chart-negative`, `--ca-chart-neutral`, `--ca-chart-accent`.
