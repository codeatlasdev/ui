---
"@codeatlasdev/ui": minor
---

Page text for a static marketing site (part of #1837). `.ca-mk-prose` takes three switches on its root, since Markdown cannot class its children: `data-lead` (the first paragraph larger, under a short brand rule), `data-lists="cards"` (bullet items as cards) and `data-steps` (ordered items beside numbered brand discs). `.ca-mk-split` with a `.ca-mk-split__media` figure puts the text beside a picture: stacked on a phone, side by side from 900px with the picture sticky while the text scrolls; `data-media="end"` puts it after the text. CSS only, in `styles/static.css`.
