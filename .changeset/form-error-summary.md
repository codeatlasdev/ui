---
"@codeatlasdev/ui": minor
---

A failed submit says so where the person is looking (#835): `FormErrorSummary` (`@codeatlasdev/ui/forms`) lists every problem at the top of the form as a link that scrolls to and focuses its field, and takes focus when you call `focus()`; `focusInvalid(root)` (root export) scrolls to and focuses the first invalid control, through nested scroll containers, smooth unless reduced motion is on. `focusField(el)` does the same for one element.
