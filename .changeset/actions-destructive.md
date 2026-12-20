---
"@codeatlasdev/ui": minor
---

A destructive action in the footer of a Drawer, Dialog or AlertDialog can sit apart from the rest (#1788). Mark its button `data-ca-action="destructive"` and put it first in `actions`. On one line it stands alone at the start, with the others at the end. When the actions stack, it goes last, a step further from the others. Until now a row of three actions was all aligned to the end, so Delete sat beside Grant. The three footers now share one stylesheet and carry `data-ca-actions`.
