---
"@codeatlasdev/ui": patch
---

Scroll-driven animations survive production minification (#1838). With `build.target: "esnext"` (what Astro sets) or Chromium-only targets, Lightning CSS folded `animation-timeline` into the `animation` shorthand, which browsers reject, so in production the overlay header of the static blocks stayed solid over the hero, `ca-mk-reveal` blocks did not reveal and wide tables lost the fade that shows they scroll. The package now writes those animations as longhands. If you set `build.cssMinify: "esbuild"` to work around it, you can remove it.
