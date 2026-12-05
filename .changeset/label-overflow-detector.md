---
"@codeatlasdev/ui": minor
---

New detector and rule `label-overflow`: a button, tab or button-like link whose own label or icon runs past its border (an equal-width row of actions squeezed onto a phone). `detect()`, `codeatlas-ui audit` and `audit_screen` report it; `control-wrap` missed it because the label stays on one line.
