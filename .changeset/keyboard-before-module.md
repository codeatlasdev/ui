---
"@codeatlasdev/ui": patch
---

On a phone, a field that takes focus while its `Sheet`, `Dialog`, `Drawer` or `MobilePane` is still opening stays in view on a slow connection: the keyboard could come up before the code that brings the field back was loaded, and the field stayed under it (#2901).
