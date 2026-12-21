---
"@codeatlasdev/ui": minor
---

New `DocumentTabs` (#1805): the tab strip of a workspace (editor, terminal, browser pane). Tabs open and close at runtime and can be reordered by drag or Alt+arrows, moved between strips of a `group` on a shared `useDnd()` engine, closed with the X, the middle click or Delete (the neighbour takes over), pinned, and renamed in place with a double click or F2. `dirty` and `busy` status marks are part of the tab's name. Only the tabs scroll, so the `actions` snippet stays in reach, and `overflow="menu"` lists every tab. Keyboard focus uses a roving tabindex.

`rovingFocus` now moves the tab stop to the chosen item (`aria-selected`, `aria-checked`, `data-active`) when the selection changes while focus is outside the group, so Tab lands on the selected item.
