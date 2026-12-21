---
"@codeatlasdev/ui": patch
---

`Whiteboard onchange` is typed and documented with its third argument (#2066). The handler already received `change` from `Canvas` (`kind` and the gesture's `key`), but the prop's type rejected a handler that declared it.
