---
"@codeatlasdev/ui": minor
---

`MasterDetail layout="stack"` (#2040): for a short page list with a summary panel of the selected item. It keeps natural height, so the page scrolls and the columns don't. When wide, the detail sits beside the list and sticks under `--ca-sticky-top`. When narrow, it follows the list in the flow while a row is selected: no full-screen layer, no back button, and focus stays on the row. The detail is the same DOM node in both layouts. The default `layout="split"` is unchanged.
