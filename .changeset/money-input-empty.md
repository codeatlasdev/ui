---
"@codeatlasdev/ui": minor
---

`MoneyInput` can be empty: pass `null` (or set `nullable`) and clearing it gives `null`, which is not zero; a `number` field behaves as before (#2323).
