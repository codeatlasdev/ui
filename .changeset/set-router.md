---
"@codeatlasdev/ui": minor
---

An app without SvelteKit can give the kit its router once (#1885). `setRouter({ navigate })` from `@codeatlasdev/ui`, called in the client entry, sends a plain click on every internal link the kit draws to `navigate` instead of reloading the document. That covers `Button href`, `IconButton href`, `Card href`, `LinkCard`, `Breadcrumb`, `PageShell backHref`, the `AuthLayout` logo and every shell link without `onNavigate`. A modified or middle click, a `target`, a `download` or another origin stays the browser's; a component's own `onNavigate` still wins, and the app's own `onclick` runs first and can keep the click. SvelteKit apps set nothing: Kit's router already follows a plain `<a>`.
