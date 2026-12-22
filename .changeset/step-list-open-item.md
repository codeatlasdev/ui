---
"@codeatlasdev/ui": patch
---

`StepWizard` no longer drops the list item being typed or changed: Continue adds it (or asks for the missing field), Back keeps it open for the way back, Discard throws it away, and `StepList` offers `settle()` and `bind:pending` for your own screens (#2322).
