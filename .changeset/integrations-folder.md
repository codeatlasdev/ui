---
"@codeatlasdev/ui": patch
---

The build-time modules (the Vite and Astro integrations, the `<head>` helpers, the brand renderer and the optional-peer table) moved from the root of the package into `integrations/` (#1926). Every import path stays the same (`@codeatlasdev/ui/vite`, `@codeatlasdev/ui/astro`, `@codeatlasdev/ui/brand`); only files under `dist/` moved, which the `exports` map never exposed.
