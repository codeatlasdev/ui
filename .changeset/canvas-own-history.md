---
"@codeatlasdev/ui": minor
---

Canvas with the app's own history (#1835). `onundo` and `onredo` handle Control+Z and Control+Shift+Z (or Control+Y) on the canvas instead of its built-in history, so an editor whose document and undo live elsewhere needs no capture-phase key handler. `onchange(doc, previous, change)` gains a third argument: `change.kind` is `move`, `delete`, `undo`, `redo` or `edit`, and `change.key` is shared by every change of one gesture, so one drag becomes one undo step without diffing documents. `api().commit(next, key, kind)` accepts the kind, e.g. `'connect'` from `onconnect`. `CanvasChange` is an exported type.
