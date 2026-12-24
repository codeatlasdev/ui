---
"@codeatlasdev/ui": patch
---

A `Kanban` with no sized parent no longer grows to its fullest column: it stops at a viewport under the app shell and each column scrolls. If you relied on the old height, pass `height="content"` (#2616).
