---
"@codeatlasdev/ui": patch
---

`auditLayout({ composition: true })` no longer reports a control as `covered` when it is free mid-scroll (#1828). It hit-tested only at scroll 0 and at the end, so a control under a fixed bottom bar at the top of the page, and above the viewport at the end, was reported though nothing covers it in between. The audit now walks the scroll in half-viewport steps and reports a control only when no position that shows it leaves it free.
