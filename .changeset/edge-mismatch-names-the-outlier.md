---
"@codeatlasdev/ui": patch
---

Detectors `edge-mismatch` and `tight-stack`: a `role="group"` whose fields share one row, such as a `NumberField` with a unit `Select` as `suffix`, is now one field of the form around it, measured by the box around both. Before, it counted as a form of its own and left the stack. `edge-mismatch` now names the field that shares its edges with the fewest others, so the finding points at the field that leaves the column. Before, it pointed at the first field of the column (#1902).
