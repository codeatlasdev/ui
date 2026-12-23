---
"@codeatlasdev/ui": minor
---

`DataTable` tells a first load from a background refresh. Pass `query={orders}`, or `loading` and `refreshing`. Rows on screen are never dimmed, and a refresh only draws a thin line after 400 ms. 

**Behaviour change:** `isLoading` still works and is deprecated, but with rows on screen it now means refreshing: the rows are no longer dimmed and the table is no longer `aria-busy`. Use `loading` to mark that the rows asked for are not there yet.

 A failed first load shows a retry. A dev warning reports a refetch that returns the same rows in another order, and simple mode breaks sort ties by `rowId`.
