---
"@codeatlasdev/ui": minor
---

`SimpleTable` row groups work on long lists and on a phone (#1821):

- `TableGroupRow count` shows the group's size after the label and is part of the toggle's name ("Maria 12").
- A group head sticks to the top while its rows scroll, right under the table's sticky header.
- In `responsive="cards"` the group head is a full-width section head above its cards, sticking under `--ca-sticky-top`. Until now it was laid out as one more card, and the cards mode skipped captions for no row. With `scroll="none"` the cards mode now still switches at 600px of the table's own width.
