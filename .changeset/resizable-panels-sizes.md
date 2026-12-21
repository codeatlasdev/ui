---
"@codeatlasdev/ui": minor
---

`ResizablePanels` can be driven from the app's own store (#1803). `bind:sizes` holds the sizes in percent, in panel order. Writing them moves the panels at once, so a saved layout can be restored or reset to its defaults from code. A drag or a key press writes them back. Without `persist` nothing goes to `localStorage`. `onlayoutchange` reports the sizes on every step of a drag; `onlayout` still fires once, when it settles.
