---
"@codeatlasdev/ui": patch
---

`useForm` now validates Valibot 1 schemas and keeps Zod refinements without a path (new `form.error`); both let invalid data through before. A schema it cannot read, or an async one, warns in development and validates nothing, as before. A touched field's error clears when another field fixes it.
