---
"@codeatlasdev/ui": minor
---

New `ReleaseTimeline` and `WhatsNewModal` (#1130). `ReleaseTimeline` groups releases (`{ version, date, title?, body?, changes? }`) by date, newest day first, with an optional search that ignores case and accents. `WhatsNewModal` opens by itself once for a version the person has not seen, lists what came after the last one they closed, and remembers the newest listed version in `localStorage` when it closes (button, Escape or the close icon).
