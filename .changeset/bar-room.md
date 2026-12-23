---
"@codeatlasdev/ui": patch
---

The bar of `StickyActions`, which `DataTable` uses for selected rows, no longer makes a page with a side gutter under 16px scroll sideways on a phone (#2728). Three audit rules (`proportional-digits`, `body-text-size`, `off-scale-type`) advise what works in an app that imports `global.css` alone, not `ca-text-*` classes that stylesheet does not carry (#2725).
