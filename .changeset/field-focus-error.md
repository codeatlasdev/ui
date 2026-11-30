---
"@codeatlasdev/ui": patch
---

A field in error shows keyboard focus: the error border stays and its halo turns solid, one edge per control, in `TextField`, `TextArea`, `NumberField`, `Select`, `Combobox`, `DateField`/`DatePicker` and `PinInput` (focus looked exactly like the error). `Combobox` draws focus on its own border like the other fields instead of the page outline around it. The field focus follows the real focus (`:has(:focus)`/`:focus-within`), so it no longer drops in WebKit after an Enter submit; in forced colors it is a `Highlight` outline (#1349).
