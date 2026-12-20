---
"@codeatlasdev/ui": minor
---

`MasterDetail` fits an inbox (#1813):

- `detailHeader` is the detail's own header row (avatar, name, status, actions), in every layout. In the narrow full-screen pane it replaces the title next to the back button, so a phone shows one header row instead of two stacked bars.
- `asideEmpty` fills the aside column while no row is selected (a "Today" panel), at the same reserved width.

The detail and aside panes now always have an accessible name, falling back to "Detail" and "Side panel" when `detailTitle` or `asideTitle` is empty. Before, a wide layout with no row selected exposed an unnamed dialog.
