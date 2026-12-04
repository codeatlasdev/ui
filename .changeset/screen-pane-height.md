---
"@codeatlasdev/ui": patch
---

`Screen` with scrolling panes (`board`, `master-detail`): the pane takes the height its frame gives it (a board in a fixed-height flex frame was 0px tall), and the empty and error messages sit in the middle of the pane. The `empty-band` detector counts the room of a pane-scrolled `Screen` as the pane's, not as a hole in the page.
