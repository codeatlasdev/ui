---
"@codeatlasdev/ui": minor
---

`TextField`, `TextArea`, `Select`, `NumberField` and `Combobox` take `size="lg"`, the height of a `Button size="lg"`, for public forms: no CSS on internal classes. One token sets both: `--ca-field-height-lg` (default: the large control height, 44px, or 38px under `density: "auto"` with a fine pointer). `MoneyInput`, `PhoneField` and `MaskedField` take it too.
