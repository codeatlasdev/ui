---
"@codeatlasdev/ui": minor
---

A plain Vite + Svelte app gets the same checks and the same fonts in dev as SvelteKit (#1886). `codeatlas-ui doctor` no longer stops at "not a SvelteKit or Astro project". It checks the theme plugin, the `global.css` import and the viewport meta in `index.html`. It warns when `colorScheme.init()` is never called and when `toast` is used with no `<Toaster />`, and reports `caErrorPlugin({ scaffold: true })`, which writes SvelteKit routes, as an error. In dev, `caThemePlugin` adds to `server.fs.allow` the real directories of the app's `@fontsource*` packages that live outside the project (Bun isolated installs, the pnpm store), together with the workspace root Vite allows by default, so those fonts no longer answer 403.
