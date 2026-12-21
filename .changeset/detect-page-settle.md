---
"@codeatlasdev/ui": patch
---

`detectPage` measures `text-zoom` and `text-spacing` once the page has settled (#1870). A `VirtualList` gives its rows their new height a few frames after the text grows, so the zoomed layout was measured with stale row offsets and rows that never overlap were reported as overlapping. After each probe, and after the `reflow` and `reduced-motion` changes, `detectPage` now waits frame by frame until nothing has moved for three frames (at most 30). An overlap the settled layout keeps is still reported.
