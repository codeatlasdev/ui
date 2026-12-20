---
"@codeatlasdev/ui": patch
---

The fixes of the `text-zoom`, `fixed-width-row` and `truncated-with-room` rules, the `v5-measure-52ch` migration note and the layout guides now say that `.ca-truncate`, `.ca-clamp` and `.ca-measure` need `@codeatlasdev/ui/styles/text.css`, imported once: `global.css` does not include it (#1856). An app that swapped its own `.ca-measure` for the library's during the 4 → 5 migration lost the style on every page without a warning.
