---
"@codeatlasdev/ui": minor
---

`codeatlas-ui audit`: a page whose library components came without `@codeatlasdev/ui/styles/global.css` now says exactly that, first and alone, with the line to add for SvelteKit and Astro (new rule `global-stylesheet`). `dead-area` is now a warning: a short list or a small settings page that is done is no longer reported as broken.

Fewer false alarms: text and links inside a closed `<details>`, code chips on two lines of a paragraph, a word wrapped in bold in a table cell, numbers in code or screen-reader tables, countdowns, data bars, a word that opens a tooltip and short lines on a phone are no longer reported.
