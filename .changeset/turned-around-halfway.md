---
"@codeatlasdev/ui": patch
---

A layer turned around halfway goes on from where it is (#2651). Reopening a `Dialog`, `Drawer`, `Sheet`, `Popover`, menu, `Accordion` or `Collapsible` while it closed, or closing it while it opened, jumped to the far end first: a drawer went 138 px further open before it left, an accordion fell from 214 px to 2 px and pulled the page with it.
