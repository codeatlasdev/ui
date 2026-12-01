---
"@codeatlasdev/ui": minor
---

Edges by intent and the rest of the focus ring (#1464, part of #1229). `--ca-edge-boundary`, `--ca-edge-separator`, `--ca-edge-surface`, `--ca-edge-focus`, `--ca-edge-selected` and `--ca-edge-error` name what a line is for; each defaults to the `--ca-outline-*`, `--ca-focus-ring` or `--ca-semantic-error` it names, has a pair in the contrast registry and is read by the fields, `Divider`, the solid and flat materials, `.ca-surface` and the one focus ring. `data-ca-ring` on a wrapper draws the ring around a control whose native input is hidden (`Checkbox`, `Switch`, `RadioGroup`, `ChipGroup`, `Rating`, `ColorField`). Kanban, the date pickers, `Chip`, `Carousel` and others declare only `--ca-focus-offset`; the Kanban column header, add and menu buttons, fold strip, hidden-column button, group header, select checkbox and clear-selection button, which drew no ring under `all: unset`, now draw it.
