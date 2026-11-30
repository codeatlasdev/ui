---
"@codeatlasdev/ui": minor
---

`VirtualList` `measureAhead`: while the list is idle, measure the rows within that many viewport heights above and below (a slice per frame, then they unmount with their heights cached), so the next scroll keeps its full distance even with a single `estimateSize` for mixed content (#1046). Off by default.
