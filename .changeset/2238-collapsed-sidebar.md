---
"@codeatlasdev/ui": minor
---

`AppShellLayout` tells its slots how much room they have (#2238): `brand`, `context`, `railTop` and `railBottom` receive `{ collapsed }`, true in the 52px rail, so the wordmark goes and the mark stays. A snippet that ignores the argument works as before. `CommandPaletteTrigger` in the rail is its icon, with the same accessible name.

`codeatlas-ui audit` folds a `SidebarNav` and judges the rail too. The new craft detector `outside-nav` reports the text of a `nav` or an `aside` painted past its side.

Folding and opening the sidebar keeps the focus on its button, which was lost to the page body. The mobile header gives the page's title its longest word: a tight row moves the actions to a second line instead of stacking the title letter by letter.
