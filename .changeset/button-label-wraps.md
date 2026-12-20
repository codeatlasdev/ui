---
"@codeatlasdev/ui": patch
---

`Button`: a label that does not fit its container (200% text, a narrow card or alert) wraps inside the button instead of spilling out of it (#1861). The button is never wider than its container, and the size tokens (`--ca-btn-sm-height`, `-md-`, `-lg-`) are now the minimum height. One-line labels, rows, grids, columns and button groups look exactly as before; under a coarse pointer every size still reaches 44px.
