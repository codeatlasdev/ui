---
"@codeatlasdev/ui": patch
---

The `cls` detector waits two frames before it reads, so a shift caused by the last image is no longer missed (#2762).
