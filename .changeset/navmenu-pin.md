---
"@codeatlasdev/ui": minor
---

`NavigationMenu` (#1078): a panel opened by hover is provisional and a click pins it, whenever the click comes (a 600 ms grace closed it after); a pinned panel stays open on leave and closes on a click on its button, a press outside, Escape or a link. A diagonal path from a button toward its panel, over a neighbour button, neither closes it nor hands it to the neighbour (safe triangle). `focusOnOpen="first"` moves focus to the first link when Enter or Space opens a panel.
