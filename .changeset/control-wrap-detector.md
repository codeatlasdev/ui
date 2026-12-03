---
"@codeatlasdev/ui": minor
---

New detector and rule `control-wrap`: in a row of three or more links or buttons (a nav, tabs, a toolbar, a segmented group), a label that breaks into two lines while the others fit on one is reported, with the fix (let the row collapse instead of squeezing the label). `detect()`, `codeatlas-ui audit` and `audit_screen` run it.
