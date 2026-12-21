---
"@codeatlasdev/ui": minor
---

`ca-mk-reveal` in `@codeatlasdev/ui/styles/static.css` (part of #1837): add it to the `class` of any static block and the block fades and rises as it scrolls into view, with no script (`animation-timeline: view()`). Without scroll-driven animations, under reduced motion and in print the block simply shows, and a block already on screen at load is never hidden. `--ca-mk-reveal-shift` (24px) and `--ca-mk-reveal-range` (60% of its entry) tune it.
