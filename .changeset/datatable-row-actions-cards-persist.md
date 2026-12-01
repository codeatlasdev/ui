---
"@codeatlasdev/ui": major
---

DataTable (`@codeatlasdev/ui/table`) gets row actions, mobile cards and a remembered layout (#1195, #1196, #1199). `rowActions={(row) => DataTableRowAction[]}` adds a pinned actions column: every visible action is in a menu button that is always there, `primary` ones are also shortcuts on row hover and keyboard focus, `hidden` ones are left out of both, and an action with `confirm` asks first in one dialog shared by the table (cancel runs nothing). The custom-cell slot added in #1193 is `rowActionsCell`. Below `md` a row is a card showing every column, headed by its column header: `meta.mobile` (`title`, `subtitle`, `meta`, `hidden`) gives each column its role, metas past three go into a "more" disclosure on the card instead of being dropped, controls in a cell keep working without opening the row, a select replaces the header row for sorting, and a long press opens a sheet with the row's actions; `mobileLayout="table"` keeps the scrolling table. `density` (`default` or `compact`, bindable) adds a toolbar toggle, and `persistKey` remembers the density and the hidden columns of that table in `localStorage`; without it nothing is stored, and blocked storage is ignored. `storageGet`, `storageSet` and `storageRemove` now also survive a blocked `localStorage`.

Migration: v5-datatable-mobile-cards
