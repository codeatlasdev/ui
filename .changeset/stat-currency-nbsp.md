---
"@codeatlasdev/ui": patch
---

`Stat` and `KpiCard`: a space between a currency symbol and the number in `value` (`R$ 1.234`, `1 234 €`) renders as a no-break space, so the symbol never separates from its number (#1157).
