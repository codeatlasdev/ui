---
"@codeatlasdev/ui": patch
---

Audit `focus-indicator`: a field's ring is read once its transition has ended, and a transparent or zero-size shadow no longer counts as a ring (#1860). Before, the ring was read as it started fading in (`oklab(0 0 0 / 0) 0px 0px 0px 0px`) and any shadow passed, so a wrapper that never draws a ring passed too. `collectFocusStops` waits up to 1s per stop for the focused control's and its ring host's transitions.
