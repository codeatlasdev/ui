---
"@codeatlasdev/ui": minor
---

`DataTable` tells a first load from a background refresh. Pass `query={orders}`, or `loading` and `refreshing`. Rows on screen are never dimmed, and a refresh only draws a thin line after 400 ms. `isLoading` still works and is deprecated: with rows on screen it now means refreshing. A failed first load shows a retry. A dev warning reports a refetch that returns the same rows in another order, and simple mode breaks sort ties by `rowId`.
