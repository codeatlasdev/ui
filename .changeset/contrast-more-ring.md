---
"@codeatlasdev/ui": patch
---

Under `prefers-contrast: more` every focus ring is 3px wide (#1229 AC5). A component that still draws its own ring set a 2px outline in a later layer and kept it.
