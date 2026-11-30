---
"@codeatlasdev/ui": patch
---

`Dialog`, `AlertDialog` and `Drawer` footers are one line or a stack, never half of each: when the actions do not fit one line they stack full width, the primary (last) action on top, decided before the first frame. Three long actions in a 360px drawer spilled off the panel's start edge (#1350).
