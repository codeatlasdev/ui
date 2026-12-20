---
"@codeatlasdev/ui": patch
---

`ToggleGroup`: the `onchange` parameter is typed from `type` again (`T | ''` for `type="single"` or none, `T[]` for `type="multiple"`, both for a `type` only known at run time), instead of failing `svelte-check` with "implicitly has an 'any' type". The value shape is exported as `ToggleGroupValue<T, M>` (#1806).
