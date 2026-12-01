---
"@codeatlasdev/ui": minor
---

`MasterDetail` gets a third region and fixed columns that never move with the selection. `aside` is a context panel beside the detail; `listWidth`, `asideWidth` and `detailMin` are fixed lengths (px, rem, `clamp()`), and the aside column stays reserved while nothing is selected or the panel is closed (`reserve`, default on). The container picks the step from those lengths, not from the window: `three` (list, detail, aside), `two` (the aside is a drawer you open with `asideOpen`) and `one` (the full-screen detail pane); read it with `bind:mode` / `onmodechange`. The aside is the same DOM node in all three. `persist` saves the dragged list width in px (`onresize` reports it). Without `aside` nothing changes.
