---
"@codeatlasdev/ui": patch
---

A colour a preset sets for one scheme alone stays in that scheme (#2531). `colors.light.brand` painted the dark charts, `colors.light.floating` left the menus of a dark page white, and the hover, selected and status colours carried over the same way. The scheme without a value now uses the library's own.
