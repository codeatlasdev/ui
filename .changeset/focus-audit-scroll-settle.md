---
"@codeatlasdev/ui": patch
---

Audit `focus-offscreen`: a stop is read once the focused control is still, meaning its rect, the scroll position and its transitions are unchanged across two frames (1 s at most). WebKit scrolls a newly focused field into view a frame or two after Tab, so the first field below the fold was reported outside the viewport (#1864). A control that stays outside the viewport is still reported.
