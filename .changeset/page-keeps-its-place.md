---
"@codeatlasdev/ui": patch
---

On an iPhone the page keeps its place under a layer (#2791):

- `bridgeOverlaysToHistory()` and `<OverlayHistory />`: closing a Dialog, Sheet, Drawer, MobilePane, CommandPalette or Lightbox, by button, Escape, scrim or Back, no longer sends the page to the top.
- SvelteKit: a reload with a layer open, and Back to a page left by a link inside a layer, return to where the reader was.
- `RouteChange`: a menu of the layout that closes after the route changed leaves the new page at its top.
- `scrollRestoreHead()` saves the right position when the page is left with a layer open, and `PullToRefresh` does not take a locked page for one at the top.
