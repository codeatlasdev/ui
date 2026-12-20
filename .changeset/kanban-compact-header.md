---
"@codeatlasdev/ui": minor
---

`Kanban` takes `compactHeader` (#1820). In the compact layout, the row above each stage's cards can now show the stage's full name, since the tab label is cut to fit. The snippet receives the column and replaces the `summary` row. Only the compact layout renders it, and without it nothing changes.
