---
"@codeatlasdev/ui": patch
---

`kitUrl` works on the SvelteKit 3 dev server (#2188). It sent `goto` the option names of Kit 2 and Kit 3 together, and Kit 3 throws on the old ones in development, so filters, tabs and pagers kept in the URL did nothing. It now sends only the names of the version that runs; `back` and `useAppBack` do too, which ends their `replaceState` deprecation warning. `AppShellLayout` no longer logs `hydration_html_changed` in development.
