---
"@codeatlasdev/ui": minor
---

`createPushWorker({ statusIcon })` from `@codeatlasdev/ui/offline/worker` (part of #1829): the small monochrome icon Android shows in the status bar, passed as the notification's `badge` image. Without it the browser draws its own, as before. It is separate from the payload's numeric `badge`, the unread count on the app icon.
