---
"@codeatlasdev/ui": major
---

Kanban collapsed and empty columns. `emptyColumns` (`'collapse'` by default, `'show'`, `'hide'`) turns a column with no cards into a narrow strip (name and count in a button with `aria-expanded`) that still takes a drop; while a card is dragged every strip opens to name its stage ("Drop in Won"), and it closes on drop or Escape. `hide` lists them in a "Hidden columns" panel that also takes a drop. `KanbanColumn.collapsed` (collapsed by the app, wins over the rule), `oncollapsechange`, a header "…" menu (Collapse, Collapse all, Expand all, plus your `columnMenu` items), `onadd` ("+" in the header), `KanbanColumn.limit` (`n/limit`, marked over it, never blocks a drop), `KanbanColumn.status`, and `onsummarychange` (the count swaps with the summary). The `empty` snippet gets `{ canMove, dragging }`; an expanded empty column no longer draws a permanent "No cards" box on the desktop board, only a quiet line that names the drop while dragging. In the compact layout empty stages move to the end of the tab strip. A keyboard drag now scrolls a whole-list target (a strip) into view.

Migration: v5-kanban-empty-columns-collapse
