---
"@codeatlasdev/ui": minor
---

Five false alarms of the audit are gone. `empty-band` leaves alone a screen without scroll that ends on its bottom edge, like a new chat (#2668). `repeated-empty` no longer counts the value of a row ("Phones: None yet") as an empty state (#2669). `optical-center` no longer takes a count positioned on the corner of an icon button for its label (#2670). `raw-text` does not judge a name the user gave when it is marked with `translate="no"`, `<code>` or `<bdi>`, or is editable, and an unmarked `kebab-case` name is a warning that says both ways out (#2690).

`mid-word-break` leaves alone code and addresses, which have to break somewhere (#2608).
