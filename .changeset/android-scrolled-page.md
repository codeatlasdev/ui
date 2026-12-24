---
"@codeatlasdev/ui": patch
---

On Android a page the reader scrolled with the keyboard open keeps that place when it closes, or its end when the place is gone. In `AppShellLayout scroll="document"` it jumped 136 px above its end.
