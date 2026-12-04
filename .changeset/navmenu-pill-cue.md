---
"@codeatlasdev/ui": patch
---

NavigationMenu `pill`: when the bar scrolls inside itself, the edge that still hides groups fades, as a wide table does. With every group in view nothing fades. The table cue's custom properties are now named `--ca-scroll-fade-start` / `--ca-scroll-fade-end` (they were internal).
