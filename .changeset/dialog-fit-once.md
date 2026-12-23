---
"@codeatlasdev/ui": patch
---

A `Dialog`, `AlertDialog` or `Drawer` lays its action footer out before it is first painted (#2732). It was measured while still closed, stacked for no reason and corrected on opening, which WebKit reported on `window` as `ResizeObserver loop completed with undelivered notifications`.
