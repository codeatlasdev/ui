---
"@codeatlasdev/ui": patch
---

Every detector finding names its element by one shared selector that matches exactly that element: on a page of alike blocks a four-level selector used to match several, so the element inspected was not the one measured. `detect`, `detectPage` and `collectFocusStops` install it in the page first; the `cls` log keeps the moved element and names it when read.
