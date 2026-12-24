---
"@codeatlasdev/ui": minor
---

`createResource` takes `refresh: every(ms, { while })` from the new `@codeatlasdev/ui/resource/refresh`, and has `stale` and `updatedAt`. Behaviour change: a failed `reload()` now keeps the data on screen (`state` stays `ready`, `error` is set) instead of clearing it; test `stale` or `error` if you relied on `state === "error"` then. `error` now stays set while a reload runs, until a load succeeds.
