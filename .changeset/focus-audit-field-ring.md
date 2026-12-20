---
"@codeatlasdev/ui": patch
---

Audit `focus-indicator` (`focus()` from `@codeatlasdev/ui/testing`) no longer reports every text field (#1860). A field draws its focus on its box (`data-ca-field-ring`) or a `data-ca-ring` group, not on the input; `collectFocusStops` now reads that wrapper into `FocusStop.ring` and `focusFindings` counts its outline or ring. A control with no indicator on itself or a wrapper is still reported. New exported type: `FocusIndicator`.
