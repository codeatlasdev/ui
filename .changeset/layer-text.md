---
"@codeatlasdev/ui": patch
---

A popover, menu, tooltip, dialog, drawer, sheet, toast or any other layer no longer takes the text style of whoever opens it (#3084): `white-space: nowrap` in a header made a popover's paragraph run across the window. Every layer now starts from the theme's body text, and what a component sets on purpose (a tooltip's size) is unchanged.
