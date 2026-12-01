---
"@codeatlasdev/ui": patch
---

`Sheet` and a bottom `Drawer` show their body on Safari iOS 26. The body was `flex: 1` (base 0) in a panel with no height of its own, and Safari sized the panel from that 0 base: only the header and footer showed. The body is now `flex: 1 1 auto`, so the panel takes the content height and still stops at its `max-height`, with the body scrolling the rest (#1535).
