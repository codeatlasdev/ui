---
"@codeatlasdev/ui": major
---

Kanban scroll, drag, selection and shortcuts. `wheelPan` (`'native'` by default: a vertical wheel over the background no longer pans the board; only deltaX, Shift+wheel and a background drag do; `'horizontal'` keeps the old pan), `edgeFade` (off by default), `autoScroll={{ edge, speed }}` (columns scroll at their edge too, top speed 900px per second whatever the frame rate; `false` turns it off), `scrollbar-gutter: stable` on column lists. A drag starts after 5px (mouse) or a 250ms hold (touch) and the held card is a fixed clone at full opacity with a 1px ring and no extra shadow. `selection="multiple"` with `selected`, `onselectionchange`: X, Shift+X, Shift+click, Ctrl/Cmd+A, Escape, an action bar and touch checkboxes; dragging or moving a selected card moves all of them and `onmove` receives a `KanbanMoveMany` (`cards`, `fromEach`). Alt+Shift+Up/Down send a card to the top or bottom (`drop="position"`); Home, End, Page Up, Page Down and Shift+Left/Right move around; `peek` opens a non-modal preview on Space (Enter then lifts). The drag engine's `scroller` option `maxSpeed` (px per frame) is now `speed` (px per second) and gains `exclusive`.

Migration: v5-kanban-wheel-native
Migration: v5-kanban-peek-space
Migration: v5-dnd-scroller-speed
