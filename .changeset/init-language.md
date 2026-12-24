---
"@codeatlasdev/ui": patch
---

`codeatlas-ui init` writes `<I18nProvider locale="en">` in the layout of a new SvelteKit app, so its date fields write English. An existing layout is not touched. `migrate` between two minors opens with the changes, and the variables listed for a component no longer include internal ones (`--ca-x-*`).
