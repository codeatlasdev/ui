---
"@codeatlasdev/ui": patch
---

`codeatlas-ui audit` renders the widths up to 768 px as a touch screen (`hasTouch`), so `(pointer: coarse)` matches in the page and the library's 44 px rule and the `target-size` detector judge the same layout: a `Button`, `IconButton`, `Select` trigger or `TextField` no longer shows up at its fine-pointer size. The `target-size` detector measures a text input by the field box around it, and `SkipLink` gets the 44 px hit area under a coarse pointer like the other controls.
