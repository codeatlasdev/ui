---
"@codeatlasdev/ui": minor
---

`codeatlas-ui check` reports a required prop or snippet that a tag does not pass (`missing-prop`, #2292), and an invented prop on a component that can be any element (`<Stack direction="row">`, `<KpiCard label="Revenue">`). Both passed before, and the number showed with no name. A prop taken from the component it extends is known, and a tag with a spread is not judged for what is missing. `Surface` takes `type` with `as="button"`.
