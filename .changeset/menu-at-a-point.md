---
"@codeatlasdev/ui": minor
---

A menu opened at a point (`ContextMenu`, `createMenu()`, `DropdownMenu anchor`) is where it was asked for inside a pane with a `transform` or `will-change` (#2657). It was offset by the pane, and not painted at all when the pane clips. `onLayerChange` also tells when an open layer moved: a menu opened again elsewhere, a scroll, a resize (#2685).
