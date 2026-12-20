---
"@codeatlasdev/ui": patch
---

A modal overlay reopened during its exit animation (a fast second press on its opener) is modal again: `Dialog`, `AlertDialog`, `Drawer`, `Sheet`, `MobilePane`, `CommandPalette`, `Lightbox` and `DocsSearch` go back into the layer stack, lock scroll, trap and place focus, and answer Escape and presses (#1789). Before, the reopened panel stayed inert and out of the stack.
