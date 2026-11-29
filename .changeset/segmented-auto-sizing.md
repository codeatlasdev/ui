---
"@codeatlasdev/ui": major
---

`SegmentedControl` sizes with `sizing="auto"` by default: equal columns while every label fits, a longer label widens only its own column, and the strip scrolls sideways when even that does not fit, so no label is cut on a phone. `sizing="equal"` keeps the previous one-width columns with an ellipsis (#1293).

Migration: v5-segmented-sizing-auto
