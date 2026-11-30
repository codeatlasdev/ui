---
"@codeatlasdev/ui": minor
---

`Button disabledReason` (#835): a disabled button that says why. It stays focusable and tappable (`aria-disabled` instead of the native attribute), carries the reason as its accessible description, and refuses the action: a click, Enter, or the Enter in a field that would submit its form only announce the reason.
