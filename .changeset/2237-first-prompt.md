---
"@codeatlasdev/ui": minor
---

A first prompt gives a screen with life, and the audit says when it did not (#2237).

- The `codeatlas-ui` skill has a step before the markup, "Give it life": a colour per kind, the one thing this screen has that a table does not, and how it looks with 0, 2 and 40 items. The app shell, list, form, settings and dashboard recipes show it: a summary that says what waits, a live preview beside a form, a "needs you" card, a next step under a short list. `get_recipe` serves them, with the admin list and the dense grid.
- New rule `colorless-screen` (warning): an app screen where only the controls and the statuses have a colour. It runs in `codeatlas-ui audit`, `audit_screen` and the dev overlay.
- New rule `cell-offset` (error): a table column whose values start a few pixels to the right of their header, which a `Button` in the cell does.
- `TableRow href` opens a record with a click on any cell, and `UserCell` takes `href` (the name is the link) and `note` (a second line that is not an email). The avatar of a `UserCell` no longer repeats the name to a screen reader.
- `focus-after-tap` no longer reports a menu item that navigates: a router moves the focus on purpose. It tries the controls of the page before those of the navigation.
- `dead-area` lets a form of three fields or more leave half of the first screen free.
- `Button` and `IconButton`: `loading` keeps the keyboard focus on the button. It was drawn with the native `disabled`, which drops the focus on the page. The button is still announced as disabled and busy, and refuses clicks and submits; a test that read `button.disabled` while loading reads `aria-disabled` now.
- `KpiGrid`: two tiles across on a phone, with a smaller number, instead of a column of tall cards. `Stat` and `TrendBadge` write `↑12.4%`, not `↑+12.4%`.
- `AppList`, `AppForm` and `AppSettings` outside an app shell fill the screen, instead of ending where their content ends.
- `KpiCard`: a long amount no longer makes the page wider than a phone when the text is enlarged.
- `EmptyResults`: `filters` is optional; `onclear` alone draws the button that clears the search and the filters of an `AppList`.
- `FormSection` inside a `FormSection` keeps its own layout.
