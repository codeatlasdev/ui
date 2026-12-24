---
"@codeatlasdev/ui": patch
---

Security: a text or a list written by someone else can no longer keep a function busy or make it throw.

- `renderBlocksToPdf` ends for any table and cuts a long word in one pass. A table shows its first 25 columns and says under it how many it has when it has more.
- `parseChat`, `parseVtt`, `diffBlocks`, `encodeQr`, `layeredLayout`, the colour parsers, `seoTags`, `sitemap` and the rich text writer take time in proportion to their input.
- `searchItems` and `searchScore` match the first 64 words of a query.
- `assignLanes` gives every edge the middle leg past 1,000 edges, with a development warning.
- A value from data called `constructor` (a block type, a tone, a locale, a status, an id) is treated as unknown instead of throwing or printing code.
- Charts, calendars, availability bars and sparklines take lists of any length.
