---
"@codeatlasdev/ui": patch
---

`detectPage` returns with the page at rest after its `reduced-motion` check (#1871). Putting `prefers-reduced-motion` back gave the entrance animations (an open `Collapsible`, the page fade) their `animation` again, and they played from the start: a check run right after measured a half-open collapsible and a shorter page. `detectPage` now waits two frames and finishes every finite animation; loops are left alone.
