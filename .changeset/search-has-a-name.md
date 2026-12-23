---
"@codeatlasdev/ui": patch
---

The search fields of `AppList` and `CommandPalette` have an accessible name (#2751). They had only a placeholder, which our own audit reports as an error, in code the app could not reach. `AppList` uses `searchPlaceholder` when the app gives one.
