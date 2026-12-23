---
"@codeatlasdev/ui": minor
---

A menu keeps to itself. Opening a `DropdownMenu` in a clickable row, or choosing an item, by pointer or by Enter and Space, no longer presses the row too (#2682); the click of a link in a menu still goes up, because a client-side router needs it. A `createMenu()` menu no longer closes when something else on the page scrolls, like a log that follows its tail, only when what it was opened on moves (#2681).
