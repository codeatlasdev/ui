---
"@codeatlasdev/ui": patch
---

`Dialog` and `AlertDialog` without a body (title + description + actions, the usual confirm) keep the same room above the footer rule as a dialog with a body, instead of the description touching the rule (#1329).
