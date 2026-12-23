---
"@codeatlasdev/ui": patch
---

`MoneyInput` selects its amount when focus arrives from `autofocus`, a script or its label, as Tab does: the first digit replaces a saved amount instead of shifting into it (843,56 and a typed 5 gave 8.435,65). A click still places the caret. The `/forms` text fields also type `hideLabel` and `onfocus`, which they already passed on (#2533).
