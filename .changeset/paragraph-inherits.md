---
"@codeatlasdev/ui": patch
---

A bare `p` takes the size and line height of what holds it (#2456). In a page it keeps the body size with a line height of 1.55 (was 1.6); inside a smaller container it is now that size. `.ca-prose` is unchanged. Remove any reset you wrote for this.
