---
"@codeatlasdev/ui": patch
---

Kanban (#1820):

- With `rows`, a folded column's cell in each row shows the stage name down the strip. Before, only the count showed in the header, so nobody could tell the empty stages apart.
- In the `quiet` variant a folded strip's button fills the strip (32 px). The column's side padding left it 16 px wide, under the 24 px target size.
- In the compact layout, a long stage name ends in an ellipsis on its tab; the selected tab shows the whole name.
