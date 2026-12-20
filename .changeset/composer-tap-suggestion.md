---
"@codeatlasdev/ui": patch
---

`MessageComposer`: a press on a `/` or `@` suggestion keeps the list open when the field loses focus before the click arrives (the order a WebKit tap was reported to use), so the tap inserts the suggestion (#1882).
