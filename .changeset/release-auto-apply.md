---
"@codeatlasdev/ui": minor
---

`releaseWatch({ autoApply: ["hidden", "navigation", "idle"] })` takes a new version by itself when nothing is typed, unsaved, open or playing, at most once per version. A required update over unsaved work now steps aside so it can be saved, and comes back on the next submit (#2594).
