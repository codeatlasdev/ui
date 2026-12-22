---
"@codeatlasdev/ui": minor
---

`Collapsible`: `count` sits right after the title instead of at the far end of the header (#2218), `headingLevel` puts the title in the heading outline, and `density="compact"` starts the body right under the 32px header (#2217). `--ca-collapsible-body-padding` sets the body's padding. A focus ring at the edge of an open body is no longer cut.

`keyboardAware` keeps the element's own bottom padding (#2224): `MessageComposer` and `StickyActions` sat flush on the bottom edge. The keyboard's height is added while it is open, and once: a composer inside `MasterDetail` was padded twice.

`Kanban variant="quiet"`: neighbouring collapsed strips no longer overlap (#2223).
