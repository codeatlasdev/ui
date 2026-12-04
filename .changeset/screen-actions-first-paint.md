---
"@codeatlasdev/ui": patch
---

`Screen`: the server markup of the header no longer cuts an action off the start edge of a narrow frame, and its height matches the hydrated header. Below 900px the primary is left out of the unmeasured row, since hydration moves it to the bottom bar.
