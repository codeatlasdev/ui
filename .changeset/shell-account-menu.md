---
"@codeatlasdev/ui": minor
---

`AccountMenu` is a panel with role, presence, a `context` slot with Undo, row shortcuts, theme and density pickers and inline sign-out confirmation. `DropdownMenuItem` children keep working (a dev warning points to `items`). New `density` store.

Behaviour change: the menu is a panel (`dialog`), not a `menu`, and Sign out is no longer red.

Migration: v5-account-menu-panel
