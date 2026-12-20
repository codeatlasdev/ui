---
"@codeatlasdev/ui": patch
---

`VirtualList` opens at the newest row, on mount and when `items` is swapped for another list in the same instance (A → B → A) (#1833). The scroll event of the list's own pin, or of the clamp when a shorter list is swapped in, often lands after the last rows were measured taller than their estimates; it was read as the user scrolling away, and the list stayed up to a viewport short of the end (measured 619 and 777 px). That event is now told from the user's by where it lands. A user scroll is still left alone.
