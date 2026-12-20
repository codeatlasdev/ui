---
"@codeatlasdev/ui": minor
---

`appleMeta` takes `standalone: false` (#1838). It always wrote `apple-mobile-web-app-capable`, so a link to a marketing site or docs saved to the iOS home screen opened as a chrome-less app. With `standalone: false` the icon and title stay, and the two `*-capable` tags and the status bar style are left out.
