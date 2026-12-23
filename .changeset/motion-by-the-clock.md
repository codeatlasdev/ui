---
"@codeatlasdev/ui": patch
---

`viewTransition`: a second navigation keeps its direction when the first one ends (#2653), and on Safari 18.0, 18.1 and Chrome 111 to 124, whose `startViewTransition` takes only a function, the page changes instead of the promise rejecting (#2654). The `smooth` scroll of `VirtualList` lasts `--ca-duration-slow` at any frame rate: it was counted in frames, half as long at 120 Hz (#2656).
