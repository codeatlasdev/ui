---
"@codeatlasdev/ui": minor
---

`VirtualList measureAhead` takes `{ rows: n }` or `{ px: n }` besides a number of viewport heights (#1833). Counted in viewports, the band grows and shrinks with the scroller, so an app had to guess how many viewports covered a 400-message thread. A count of rows or pixels covers the same band at any scroller height. A number still counts viewports.
