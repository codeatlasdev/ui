---
"@codeatlasdev/ui": patch
---

`NumberField` with `locale` reads the locale's group and decimal marks: `1.234,56` is 1234.56 in `pt-BR` (it was stored as 1.234). Text that is not one number now stays with an error and leaves `value` as `null` instead of a shorter number. `SliderField` no longer reads a prefix of such text either.
