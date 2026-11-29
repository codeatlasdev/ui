---
"@codeatlasdev/ui": minor
---

`CommandPaletteTrigger`: a visible "Search" button with the platform keycap and `aria-keyshortcuts`, so the palette opens on a phone too. `CommandPalette` takes `commands` (`{ id, label, run, icon?, group?, keywords?, description? }`): actions listed before the routes under their group, searched by label, description, group and keywords; picking one runs it and closes the palette. Command groups are labelled `role="group"`, so two commands with the same label stay distinguishable (#1179, #1137).
