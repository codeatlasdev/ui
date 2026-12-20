---
"@codeatlasdev/ui": patch
---

`Kanban` column header: when the stage name, the count and the `summary` do not fit on one line (a long name, or the text spacing of WCAG 1.4.12), the summary wraps below instead of cutting the name to an ellipsis (#1820). With `rows` the headers keep one line (they share a sticky row of fixed height).
