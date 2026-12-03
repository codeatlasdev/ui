---
"@codeatlasdev/ui": patch
---

`gutter` detector: a scroll strip's edge is its content box, so the touch room a `ScrollRow` reserves with padding (cancelled by a negative margin) no longer reads as text 7px from the screen edge.
