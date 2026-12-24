---
"@codeatlasdev/ui": patch
---

Fixes for things that jumped or blinked:

- `DocsNav collapsible` (and `DocsShell collapsibleNav`) keeps the groups you opened or closed when you go to another page in the same tab. The current page's group still opens.
- The docs search hint shows `⌘K` on Apple devices from the first paint, without first showing `Ctrl K`.
- Closing a dialog, sheet, drawer, lightbox, command palette or docs search now fades the dimmed background out. Before, it vanished at once. The page still answers right away.
