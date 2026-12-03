---
"@codeatlasdev/ui": patch
---

`codeatlas-ui lint` and `check_svelte` flag every written-out color, not only `#rrggbb`: an `rgb()`, `hsl()`, `oklch()` or `oklab()` literal and a named color (`white`, `red`) in a color property are `literal-color` too. A token definition, a `var()` fallback, a relative color over a token and a `color-mix()` of tokens are still allowed.
