---
"@codeatlasdev/ui": minor
---

`DataTable` without controlled props sorts by what the column's accessor returns, a nested key or an `accessorFn` included, and takes `defaultSorting`, the sort it starts with. Its search ignores accents: "joao" finds "João" (#2904).

Behaviour change: a sorted table can show its rows in another order. Numbers and dates go by value (9 before 10), text ignores case and accents and counts the numbers in it ("Item 9" before "Item 10"), and a column whose `id` is a row field but whose `accessorFn` returns something else goes by the accessor, not by the field.

Migration: v5-table-sort-by-value
