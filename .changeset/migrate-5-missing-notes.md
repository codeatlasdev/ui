---
"@codeatlasdev/ui": patch
---

`codeatlas-ui migrate --from 4 --to 5` covers three API changes it did not mention (#1857):

- `v5-numberfield-null`: a cleared `NumberField` gives `null`, so `migrate` lists every `onchange` and `bind:value` call site, with the warning not to turn "cleared" into `0` with `?? 0`.
- `v5-button-variant-text`: `migrate` rewrites `variant="text"` to `variant="ghost"` on `Button` and `IconButton` imported from `@codeatlasdev/ui`, and the dev warning cites the migration.
- `v5-display-options-storage`: `useDisplayOptions` does not read a view preference an app saved in its own format.
