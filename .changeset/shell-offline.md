---
"@codeatlasdev/ui": minor
---

New `OfflinePage` tells "no internet" from "server not answering" and comes back by itself; `init --with pwa` writes it. The service worker `init` writes is no longer started under `vite dev`; in an app set up before, wrap your call: `if (!import.meta.env.DEV) createAppServiceWorker(…)`.
