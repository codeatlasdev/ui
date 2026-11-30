---
"@codeatlasdev/ui": major
---

DataTable (`@codeatlasdev/ui/table`) gains the behaviour of a real work table (#1193, #1194, #1197, #1198). `stickyHeader` (default on), `pinFirstColumn` and `rowActionsCell` (a last column pinned to the right) with opaque pinned cells, and `maxHeight` to bound the scroll region; without a bound the table adds no inner scroll. With `onRowClick` rows are tab stops that Enter and Space activate, `rowLabel` names them and `onRowIntent` fires once per pointer entry for prefetching; the scroll region is a named region that is focusable while it overflows. `isLoading` sets `aria-busy`, renders one page of placeholder rows with the loaded height when there are no rows, and a bar over the old rows otherwise. A table with no records and no filter says "No records" instead of "No results", and `onClearFilters` makes the empty state's button a "Clear filters" that clears the search and your facets (without it the button still clears only the search). The empty state's default sub-text now mentions filters.

Migration: v5-datatable-sticky-header
