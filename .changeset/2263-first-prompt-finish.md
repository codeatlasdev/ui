---
"@codeatlasdev/ui": patch
---

Finish of the first screens an agent writes (#2263). A `SimpleTable` in a `Card padding="none"` takes the card as its frame: no border inside a border, the head in the card's own fill, and the outer cells aligned with the card's title at every width. `KpiGrid` puts four cards in a row from 52rem, so a long amount fits at 768px. On a phone, a `PageShell` whose header holds only the title (shown by the shell's bar) leaves no empty band above the content, and a title alone is centred on its icon tile. `dead-area` counts two fields to write in as a form.
