---
"@codeatlasdev/ui": minor
---

Menus and listboxes: the row under the keyboard is neutral (the selected fill, with a 3:1 edge) instead of a solid
block in the focus ring colour. New theme keys `highlight` and `highlightContrast` (tokens `--ca-highlight-bg`,
`--ca-highlight-fg`). Visual change: `defineTheme({ colors: { light: { highlight: <your focusRing> } } })`, set per
scheme, brings the solid fill back.
