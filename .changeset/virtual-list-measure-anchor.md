---
"@codeatlasdev/ui": patch
---

VirtualList (#1833):

- A row that mounts no longer re-lays out the list when its height is already known. Every mount read its box and stored an unrounded height, while the observer stores it to 0.01 px, so the two never matched. Scrolling back over 300 rows re-laid out the list 64 times, once per row, and a fling over a chat timeline spent twice as long in layout as on 4.6. Rows are now measured by the observer alone.
- The reader no longer jumps when the "Load older" header leaves (the last page arrived), appears or resizes. The row under the reader stays where it was; before, it moved by the header's 60 px.
- The list stays pinned to the newest row when the viewport shrinks while you are at the end, also after you scrolled there yourself.
