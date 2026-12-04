---
"@codeatlasdev/ui": patch
---

A definition table stacked on a phone (`.ca-table-wrap[data-reflow]`) no longer scrolls inside its card when the row's title is long code. The first cell's code stays on one line in a wide table, but once the rows stack the title is as wide as the card, so its code breaks inside its chip like any inline code.
