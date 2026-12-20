---
"@codeatlasdev/ui": minor
---

`ActivityStrip` takes `scale`, `axis` and `marks` (#1787). When one side dwarfs the other, as when a chat receives far more than it sends, the quiet half used to stay almost empty. Now:
- `scale="side"` scales each side to its own peak.
- `axis="proportional"` gives each side the share of its peak, from 20% to 80% of the height.
- `marks` draws instants (the session dropped, "now") as a dashed line on a column, and its label is spoken with that column.

The defaults (`shared`, `center`) draw as before.
