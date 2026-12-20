---
"@codeatlasdev/ui": patch
---

Faster first dev start in every Vite app (plain Vite, SvelteKit, Astro): the published package imports each `@lucide/svelte` icon by its own path. A single import from the icon barrel made Vite's dependency pre-bundle compile all ~2000 icons; measured on a plain Vite 6 app, the first render after a cold start goes from 2.5 s to 1.65 s and the pre-bundled chunk from 9.4 MB to 6.5 MB. No `optimizeDeps.exclude` is needed (excluding the package doubled the cold start: 5.6 s, 250 requests).
