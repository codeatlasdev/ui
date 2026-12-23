---
"@codeatlasdev/ui": patch
---

Charts load each ECharts series type only when a chart draws it: a page with bar and line charts downloads about 196 KB gzip of ECharts instead of 254 KB. (#2687)
