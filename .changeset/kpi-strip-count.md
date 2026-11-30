---
"@codeatlasdev/ui": minor
---

`KpiGrid variant="strip"` (one surface, dividers, 2 x 2 on a phone) and `KpiSkeleton`; `KpiCard` and `Stat` count to a new value (`animate`, off under reduced motion), take `format` (`number`, `currency`, `percent`) and `currency`, and `value={null}` reads "No data" at the same height. Dev builds warn about a `KpiCard` with neither `hint` nor `trend`.
