---
"@codeatlasdev/ui": minor
---

`CaptionButtons` works with Windows 11 snap layouts (#1802). `onmaximizerect(rect)` reports the maximize button's box for the native `HTMAXBUTTON` hit-test region: on mount, on every move or resize, and `null` on unmount. `maximizeState` draws the hover and press the native window reports while it owns the pointer, the same way as `:hover` and `:active`. The window-chrome guide describes the native half.
