---
"@codeatlasdev/ui": patch
---

`caUI` stops the Astro build when a font `src` is a Vite dev-server path (`/@fs/…`, `/@id/…`, `/node_modules/…`) and names the font and the fix (#1838). A `?url` font import in a `theme.ts` that `astro.config` loads gives such a path: the build wrote it into every page and copied no file, so the font 404ed. The Astro guide now loads the font from `public/`.
