---
"@codeatlasdev/ui": major
---

The service worker `init --with pwa` writes uses `createAppServiceWorker` (`@codeatlasdev/ui/offline/worker`): an update waits for the page (`UpdateNotice`, `releaseWatch().apply()`) instead of calling `skipWaiting()` on every install, so a deploy no longer swaps the code of an open session (#1110).

Migration: v5-init-sw-waits
