---
"@codeatlasdev/ui": minor
---

Kanban quiet look. `variant="quiet"`: flat columns with no gap, a status dot instead of the rail, 13px/500 titles and a 13px count, cards with a 0.5px ring instead of a border, hover that only lightens the fill, selection by ring, `prefers-contrast` and `forced-colors` handled. `density="compact"` tightens the card padding, the card gap and chips (a fifth more cards per screen, 44px kept on touch). `moveVisibility="hover"` shows the "Move to…" button on hover and focus with its room always reserved (`--ca-kanban-move-gutter`, `--ca-kanban-move-size` on each card), nothing moves and no text is covered; touch keeps it in the row. New `CardChip` (24px pill, only the 9px dot and 14px icon carry colour) and `CardMeta` (the 12px secondary row). Tokens `--ca-kanban-card-bg`, `--ca-kanban-card-bg-hover`, `--ca-kanban-card-ring`, `--ca-kanban-head-h`, `--ca-kanban-col-pad`, `--ca-kanban-text-weight`.
