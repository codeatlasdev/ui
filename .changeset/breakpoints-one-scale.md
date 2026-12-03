---
"@codeatlasdev/ui": patch
---

`BREAKPOINTS`, `mediaUp(step)` and `mediaBelow(step)` are exported from the package root, and every component that watches a width reads the scale through them. The canvas minimap now turns on from the `lg` step (1200px), not 1280px. `lint:tokens` fails a `matchMedia` with a typed width in a script.
