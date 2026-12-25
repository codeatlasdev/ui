---
"@codeatlasdev/ui": minor
---

`DataTable` without controlled props sorts by what the column's accessor returns, a nested key or an `accessorFn` included, and takes `defaultSorting`, the sort it starts with. A table that sorts today can show its rows in another order: numbers and dates go by value (9 before 10), and text ignores case and accents and counts the numbers in it ("Item 9" before "Item 10"). Its search ignores accents too: "joao" finds "João" (#2904).
