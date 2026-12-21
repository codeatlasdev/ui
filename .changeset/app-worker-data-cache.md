---
"@codeatlasdev/ui": minor
---

`createDataCache({ match, max })` in a new entry, `@codeatlasdev/ui/offline/worker-data` (part of #1829): next to `createAppServiceWorker`, same-origin GET requests whose path matches `match` (`["/app/"]`) go to the network first and fall back to the last good answer when the network fails, so an installed app shows what it last saw while offline. The answers live in their own cache, `app-data`, which is the user's: `CLEAR_USER_CACHES` deletes it on sign-out, as it does every cache without the `ca-` prefix. Error answers are never kept, and at most `max` (50) are. It is its own entry so a worker that keeps no user data offline does not ship it; `@codeatlasdev/ui/offline/worker` is unchanged.
