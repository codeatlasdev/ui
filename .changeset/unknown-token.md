---
"@codeatlasdev/ui": minor
---

`codeatlas-ui check` and the MCP `check_svelte` report `unknown-token`: a `var(--ca-*)` that neither the library nor the app defines (#1891). The browser silently takes the fallback or nothing, so a guessed `--ca-font-size-sm` used to render the text at the inherited size with every check green. The finding names the token that was meant (`--ca-font-size-sm` → `--ca-font-size-body2`). A name counts as defined when it is a token, a component variable, a knob of the package's style sheets read with a default (`--ca-sticky-top`), or declared anywhere in the app (`--ca-x:`, `style:--ca-x`). The app's theme domain tokens (`--ca-token-*`) and names built at run time are skipped. A `var(--ca-x, fallback)` is still reported.

Found by the rule in the package and its site: `--ca-space-0` is now defined (`0px`; `gap="0"` and `p="0"` read it and only worked because the property's initial value is 0); `Boundary` lists `--ca-boundary-row` and `--ca-boundary-card` among its variables (the generator now reads the knobs a component's markup reads); and the `Kanban` docs and demos use `--ca-semantic-info` / `-warning` / `-success`, whose stage colours were missing before.
