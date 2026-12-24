---
"@codeatlasdev/ui": minor
---

`createResource` takes `refresh: every(ms, { while })` from the new `@codeatlasdev/ui/resource/refresh`, and has `stale` and `updatedAt`. With `refresh`, a failed load keeps the data on screen (`state` stays `ready`, `error` is set); otherwise it clears it, as before.
