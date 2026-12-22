---
"@codeatlasdev/ui": patch
---

`StickyActions` stays on the bottom edge when the window scrolls (#2293). In a route with no `AppShellLayout`, `PageShell` was a scroll container that never scrolled, so the bar moved up with the page and stopped over the content. A `PageShell` with nothing to scroll now leaves the scroll to the window, and a focused control is brought clear of the bar.
