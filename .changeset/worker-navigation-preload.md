---
"@codeatlasdev/ui": minor
---

`createAppServiceWorker` turns on navigation preload, so a page load no longer waits for the service worker to start before asking the server; offline it still gets the shell or offline page (#2398).
