---
"@codeatlasdev/ui": patch
---

`dead-area` knows two regions that are blank by nature (#2287): the column of a `Kanban`, where a card is dropped, and the pane of a `MasterDetail` that says what to select. A pane that says nothing is still reported.
