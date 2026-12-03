---
"@codeatlasdev/ui": minor
---

Focus engine: one edge, not two. A control with a visible border (`data-ca-edge`: outlined `Button` and `IconButton`, `LinkCard`) now turns its border into the inner edge of the focus ring, flush with no gap, instead of drawing the ring 2px outside the border. Filled controls keep the gap ring. Focus that lands on something you do not operate (a dialog panel opened by script, the `<main>` a skip link focuses, a `tabindex="-1"` section, heading, alert or plain surface) draws no ring. Everything else keeps it: Tab stops (a scroller, a listbox that moves `aria-activedescendant`) and roving items of any role (a canvas node, a calendar day, a grid cell). Forced colors keeps the ring on `Highlight` for wrapped controls too. A bordered control of your own opts in with `data-ca-edge` and `border-color: var(--ca-edge-border, <your colour>)`.
