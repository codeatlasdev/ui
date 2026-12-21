---
"@codeatlasdev/ui": patch
---

The audit no longer reports a pannable canvas as broken (#1867). `auditLayout` skips the overlap of a canvas panel (`CanvasPanel`: zoom controls, minimap) with the nodes of its own canvas, and the scroll arrows of a Kanban board (`.ca-kanban__nav`) are in the default `intentional`; content under any other floating box is still reported. The `label-measure` detector no longer calls a node "cut by an edge" when it lies wholly past the box of an ancestor that clips (`overflow: hidden` or `clip`, the viewport of a canvas); a label across that box's edge still is.
