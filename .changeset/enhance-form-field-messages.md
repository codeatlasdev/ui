---
"@codeatlasdev/ui": minor
---

`enhanceForm` takes `fieldMessages` (part of #1837): the page's message per field name, as one text or one per validity state (`{ email: { valueMissing: "…", typeMismatch: "…" } }`), shown instead of the browser's `validationMessage`, which is in the browser's language. A state left out still falls back to the browser's message. With `json: true`, a checkbox without a `value` is now sent as `true` or `false` instead of `"on"` or nothing. `FieldMessages` and `ValidityKey` are exported from `@codeatlasdev/ui/static` and `@codeatlasdev/ui/forms`. `./static` ships fewer bytes than before: `enhanceForm` now carries only its own strings of the `forms` group, not those of the phone, CEP and money fields.
