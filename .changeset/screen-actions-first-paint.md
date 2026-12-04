---
"@codeatlasdev/ui": patch
---

`Screen`: before the header has measured what fits (the server markup, before hydration), its actions wrap and never run past the start edge of a narrow frame, where a clipping page cut the first one.
