---
"@codeatlasdev/ui": patch
---

`auditLayout` no longer reports text overlaps between rows of a long list that the browser skipped with `content-visibility: auto` (#1863). A skipped row is never painted: it keeps the `contain-intrinsic-size` placeholder height, and the controls inside it, laid out at their real size, spill into the next placeholder. The audit now leaves out what `checkVisibility({ contentVisibilityAuto: true })` reports as skipped, in the overlap, clipping, composition and touch-target checks.
