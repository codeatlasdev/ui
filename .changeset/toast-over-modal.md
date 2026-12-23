---
"@codeatlasdev/ui": minor
---

A toast can be seen and pressed while a `Dialog`, `Sheet` or `Drawer` is open (#2680). It was painted under the scrim and inert, so the Undo of `undoable()` could not be used from a dialog. The `Toaster` now moves into the topmost modal and back; pressing a toast does not close the dialog.
