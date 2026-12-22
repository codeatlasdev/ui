---
"@codeatlasdev/ui": minor
---

The audit reports stacked fields and cards that touch (#2268): `touching-blocks`, a craft detector of `codeatlas-ui audit`, the dev overlay, `audit_screen` and `detectCraft`. A label nearer to the field above it than to its own field reads as that field's caption, and two rounded cards with no air between them look like a mistake. `codeatlas-ui check` reports the sure case from the source, with no browser: two fields straight in a `Card` with no `gap`. Joined controls, tables and tight lists of choices are not findings.

Pure black is no longer read as transparent: a black focus ring counts as a visible focus, and a black box as a painted one.
