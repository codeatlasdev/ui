---
"@codeatlasdev/ui": patch
---

`gutter`, `label-measure` (`testing/detectors`), `focus-obscured` (`testing/detectors/page`) and the edge check of `auditLayout({ composition })` measure an element inside a horizontal scroll strip (`overflow-x: auto` or `scroll`, content wider than its box) against the strip's visible box, not the viewport: the tabs of `AppSettings` below 900 px are reached by scrolling and are no longer reported as cut or past the edge. The strip's own edge keeps the gutter (or is full-bleed), and an overflow under `hidden` or `clip`, or with no scroller, is still reported (#1642).
