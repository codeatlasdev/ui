---
"@codeatlasdev/ui": patch
---

The 4 → 5 migration note `v5-focus-modality` points a desktop shell with its own pre-paint script to the theme's `prepaint` (#1794). Its platform classes and window chrome move there, and the kit's theme script, the one that writes `data-ca-focus`, runs again. Copying the two listeners stays the fallback for an app that keeps its own script.
