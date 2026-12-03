---
"@codeatlasdev/ui": minor
---

`Tabs` leaves 12 px between the tab list and its panel (`--ca-tabs-gap`), so the two no longer read as one block. New detector and rule `glued-panel` reports a tab panel that starts less than 8 px below its horizontal tab list. `DocsHeader` section links are quieter: 8 px padding (`--ca-docs-section-px`) and the current page marked by a thin line under its text.
