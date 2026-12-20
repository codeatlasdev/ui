---
"@codeatlasdev/ui": patch
---

`RankedBar`, `SegmentedBar`, the `ChartCard` legend, `ApprovalCard` details, `Screen` status and `WorkspaceFrame` status chips render every row when two share a label (a placeholder state reserving rows with `label: ""`, two stages with one name), instead of throwing `each_key_duplicate` and taking the page down. Rows with one label share a series colour; a row's own `color` tells them apart (#1811).
