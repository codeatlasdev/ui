---
"@codeatlasdev/ui": patch
---

`PageShell density="compact"` on a phone (#1830): with a `data-priority="primary"` action, the title now keeps its 12rem floor and the other actions fold into the More menu. Before, every action that fit stayed on the row and squeezed the title to a sliver; at 390px "Deals" was 2px wide. Without a primary action nothing changes.
