---
"@codeatlasdev/ui": patch
---

`SkipLink` paints nothing and takes no tap until it has keyboard focus. It waited above the screen, and iOS Safari, which shifts fixed boxes while its bars move, showed half of it over the page (#2304).
