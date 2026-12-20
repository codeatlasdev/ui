---
"@codeatlasdev/ui": minor
---

`Collapsible` takes `count`, `actions` and `density` (#1839). A record panel section (tasks, files, a timeline) can now have the header `PropertyList collapsible` has: a count beside the title, and icon buttons at the end that never toggle the section because they sit outside the trigger. `density="compact"` gives a 32px header with caption text (44px under a coarse pointer). The root is now a grid holding the trigger, the count and the actions, with the content on the row below. `.ca-collapsible > .ca-collapsible__trigger` still matches.
