---
"@codeatlasdev/ui": patch
---

`Sparkline`: a series of zeros draws a flat line again instead of the "no data yet" placeholder; an idle CPU at 0% is a measurement. Only missing values (`null`) and fewer values than `minPoints` mean no data: pad history you do not have with `null`, not `0` (#1796).
