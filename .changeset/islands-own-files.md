---
"@codeatlasdev/ui": patch
---

Astro: a component hydrated from the package root (`import { CopyButton } from "@codeatlasdev/ui"` with `client:load`) sends its own file to the browser. It sent the whole library, and to every page of the site: 407 KB of compressed JavaScript where the component needs about 26 KB. `caUI()` does it for `.astro` and `.mdx` pages; nothing changes in your code (#2771).
