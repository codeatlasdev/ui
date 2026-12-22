---
"@codeatlasdev/ui": minor
---

A colour per kind, and defaults that no longer draw a gray screen (#2237).

- A categorical palette of eight colours, `--ca-cat-1` to `--ca-cat-8`, readable on the surfaces of every preset in light and dark (4.5:1 for text, measured in the tests). `catTones(["pix", "card", "boleto"])` gives each kind of thing one colour for the whole app. The tones `cat-1` to `cat-8` work on `Badge`, `KpiCard`, `PageShell`, `Screen` (`entity.icon`, `entity.tone`), `NavModule` and `NavItem`, so a module has the same colour in the navigation and on its page. `data-tone="cat-3"` on an element of yours sets `--ca-cat`, `--ca-cat-subtle` and `--ca-cat-text`.
- `IconTile`: an icon in a tinted square, for rows and cards of things that have no picture.
- `AppList`, `AppForm` and `AppSettings` take `icon` and `tone`, as `PageShell` does. On a phone inside the app shell the icon goes away with the title the bar already shows (#2242).
- `AppList`: the table starts at the page's gutter instead of the window's edge, its rows are on paper like a card, and one page of rows has no page buttons.
- `SimpleTable`: `class="num"` on a `th` and its `td`s aligns amounts at the end of the column.
- `KpiCard` and `Stat` write `trend` in the app's locale (`+12,4%` in pt-BR); `tone` also colours the corner icon.
- Charts: `BarChart` and `LineChart` with no `valueFormatter` lost every number of the value axis; they are back, written in the app's locale. One series has no legend, since the title already names it.
- `formatDate("2026-11-28")` is that day in every time zone; west of Greenwich it was the day before.
- The count of a bottom navigation tab sits on the icon's corner, not over it. A `FilterGroup` that wraps is a rounded box, not a blob. Two people side by side get avatar colours that are further apart.
