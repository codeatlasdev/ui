---
"@codeatlasdev/ui": major
---

Overlay contract (#1299). `Sheet` and `DocsSearch` read the `sheet` role like Dialog, AlertDialog and Drawer (`--ca-sheet-bg`, `-border`, `-shadow`, `-blur`); DocsSearch and `Tour` painted the browser's `Canvas` instead of the theme surface, and `Tour` now has the Popover look (overlay fill, border, radius, shadow). Every overlay panel is measured for text contrast over a busy page (4.5:1 over black and over white, 3:1 for disabled labels) and for painting from the overlay tokens; a census fails when a new `<dialog>` or `FloatingLayer` component is neither measured nor listed with a reason.

Migration: v5-sheet-role-tokens
