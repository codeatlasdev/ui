---
"@codeatlasdev/ui": patch
---

A closed `Popover`, menu, `Tooltip` or `HoverCard` is gone when its own exit ends (#2650). With a finite animation running in its content (a highlight, a spinner with a capped count) it faded out, came back at full opacity and stayed until that animation ended. `Dialog`, `Drawer` and the other overlays no longer stay mounted for it either.
