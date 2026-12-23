---
"@codeatlasdev/ui": patch
---

`caThemeHandle` gives its theme script the CSP nonce SvelteKit put on the page, so a `csp.mode: "nonce"` policy no longer blocks it (#2665).
