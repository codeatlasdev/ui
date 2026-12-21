---
"@codeatlasdev/ui": minor
---

Two detectors of `detectPage` find content that is on the page but out of reach (#1872, #1846). `unreachable-content` reports text or a control past the bottom of a box with `overflow-y: hidden` or `clip`, which no gesture scrolls: the flex child with `overflow: hidden` that shrinks to its scroll column and cuts every row past the first screen. A line clamp, a carousel, a canvas and a box the app scrolls itself are left alone. `painted-over` reports the labels of a fixed or sticky bar under an opaque box with `pointer-events: none`, which every hit test misses: a decorative band over a bottom navigation kept low by a stacking context. Both are opt-in: they run when `detectPage`'s `only` names them, or with `codeatlas-ui audit --detectors unreachable-content,painted-over` (and `audit_screen`'s `detectors`). They carry a rule of the registry (topic "Hidden content") and take a `Window` as well as a Playwright page.
