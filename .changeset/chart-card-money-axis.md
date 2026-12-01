---
"@codeatlasdev/ui": minor
---

`@codeatlasdev/ui/charts`: new `ChartCard`, the card a chart lives in. It shows a dot legend for two or more series (`legend={false}` with two or more warns in dev) and keeps one body height for `ready`, `loading`, `empty` and `error` (`onretry` adds a retry button). New `moneyAxis()`, a formatter for amounts in minor units (`150000` is `R$ 1,5 mil`), and `LineChart` / `BarChart` take `axisFormatter` for the value-axis ticks so `valueFormatter` can keep the exact amount in the tooltip.
