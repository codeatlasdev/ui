---
"@codeatlasdev/ui": patch
---

`<OverlayHistory />` / `bridgeOverlaysToHistory`, in browsers with the Navigation API: a Dialog opened in the handler that closes a Sheet, Drawer or Dialog stays open (#2208), and `open = false` followed by `goto()` in one handler ends on the target, with one Back to the page the dialog was opened on (#2209). The bridge waits for the `popstate` of its own traversal before it pushes again, and never starts a second traversal while one is in flight.
