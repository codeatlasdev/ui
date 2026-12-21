---
"@codeatlasdev/ui": minor
---

`codeatlas-ui init` sets up a plain Vite + Svelte 5 app (#1886). It used to refuse anything that was not SvelteKit or Astro. A project with `svelte` and `vite` and neither of those is now its own target. `init --write` creates `src/lib/theme.ts` and adds `caThemePlugin(theme)` to the Vite config (never `caErrorPlugin`, which writes Kit routes). It adds the `global.css` import and `colorScheme.init()` before `mount()` to the entry `index.html` loads, `<Toaster />` to the component it mounts, and the viewport meta. Without `--write` it prints the same changes as diffs. `init --agents` now also works in a project init does not set up, wiring only the agents.
