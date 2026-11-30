---
"@codeatlasdev/ui": major
---

Focus (#1229, part): `Dialog`, `Sheet` and `Drawer` open with focus on the panel instead of the close button, so WebKit no longer draws a focus ring on the X after a tap; `use:autofocus` and the `autofocus` attribute still win. The focus ring of `Tabs variant="line"` is drawn inside the tab, so the scrolling strip no longer cuts it to two side bars.

Migration: v5-modal-focus-panel
