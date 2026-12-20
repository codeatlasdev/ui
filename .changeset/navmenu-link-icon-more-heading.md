---
"@codeatlasdev/ui": patch
---

NavigationMenu: a top-level `NavigationMenuLink` in the bar looks like a group's button beside it (#1819). It drew the 32 px tinted icon block meant for panel rows, which made it 48 px tall against the trigger's 36. The block stays inside panels; in the bar the link has the plain icon, the trigger's height and gap, and in the `pill` the same rounded fill. An open panel now renders inside its list item, so the bar's list only holds list items.

NavMoreSheet: a group that is one row of the same name (`{ title: "Home", rows: [{ label: "Home" }] }`) no longer shows "Home" over "Home". The title stays the group's accessible name, visually hidden.

Internal: the `99+` badge cap was written in five places of the shell. `capCount` in `AppShell/count.ts` is now the one rule.
