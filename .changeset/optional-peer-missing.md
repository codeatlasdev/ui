---
"@codeatlasdev/ui": minor
---

An entry point imported without its optional peer now fails with the peer's name and the install command. `caThemePlugin` (and `caUI` in Astro) checks `@codeatlasdev/ui/charts`, `/table`, `/code`, `/markdown` and `/testing` when Vite resolves the import and stops with `` `@codeatlasdev/ui/charts` (charts) needs the optional peer `echarts`, which is not installed. Fix: bun add echarts ``, instead of `[MISSING_EXPORT] ... __vite-optional-peer-dep`. `codeatlas-ui check` has a new rule, `optional-peer`, for the same import in a `.svelte` file; `codeatlas-ui doctor` reads one table with it and also counts a peer found in `node_modules`, and no longer asks for `axe-core` for `@codeatlasdev/ui/testing/detectors`, which does not import it.
