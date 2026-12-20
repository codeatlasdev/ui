---
"@codeatlasdev/ui": minor
---

`SegmentedControl` `overflow="stack"`: when the segments do not fit their container, the same options are laid out one per row (`[data-stacked]`, the selected row filled), and back to a strip once there is room, so a label is never half hidden by the sideways scroll (#1825). Every arrow key now moves between segments (Down and Right to the next, Up and Left to the previous), as in a native radio group.
