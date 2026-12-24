---
"@codeatlasdev/ui": minor
---

`<Toaster id>` and `toast(…, { toaster })` route a toast to one Toaster, and a second Toaster no longer shows every toast twice; `max` counts per Toaster (#2509). A second Toaster without an `id` now stays empty.
