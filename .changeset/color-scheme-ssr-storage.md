---
"@codeatlasdev/ui": patch
---

`colorScheme` no longer reads `localStorage` during server rendering, so SSR apps on Node 25 and later stop printing "localStorage is not available because --localstorage-file was not provided".
