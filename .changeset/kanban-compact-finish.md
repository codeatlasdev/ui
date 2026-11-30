---
"@codeatlasdev/ui": major
---

Kanban compact layout (#1064): the next stage peeks in at the right edge (`--ca-kanban-peek`, 16px); an empty stage is as tall as its content, and every stage stretches back while a card is dragged so a low drop still lands; "Move to…" is a bottom sheet listing every stage with its count (current one disabled); `KanbanColumn.hidden` keeps a stage out of the strip and the track, listed under a "+N" button and still a "Move to…" destination. The desktop board is unchanged.

Migration: v5-kanban-compact-sheet
