---
"@codeatlasdev/ui": patch
---

`Kanban` wheel: the target is decided on the first tick of a gesture and held until the wheel rests (160 ms), so a wheel that starts between columns keeps panning the board when a column list slides under the cursor; Shift+wheel always pans the board, over a column list too (#1049).
