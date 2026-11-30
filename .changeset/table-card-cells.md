---
"@codeatlasdev/ui": minor
---

`SimpleTable responsive="cards"` knows three kinds of field. `data-cell="multi"` on a `<td>` (chips, tags) puts the caption on its own line and the values at the card's full width under it, wrapping as a flow; `data-cell="actions"` moves the cell into the card header beside the first cell, without a caption or a row of its own. A column whose header is only `.ca-sr-only` text is an actions column without the attribute and no longer shows its hidden header as a visible caption (#1341). The root carries `ca-table-wrap--cards` again next to `ca-table-root--cards`, so app rules written against the 1.x class match (#1311).
