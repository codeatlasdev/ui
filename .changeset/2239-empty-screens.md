---
"@codeatlasdev/ui": minor
---

A mostly empty screen no longer passes the audit.

- `dead-area` and `long-page` run in `codeatlas-ui audit`, the MCP `audit_screen` and the dev overlay (#2239). They were measured only by `auditAlive`. `dead-area` is an `error`, says the size of the hole and gives its rectangle; its fix names the moves in order (an aside, a next step, an `EmptyState` with a scene, the detail beside the list). It starts at 900 px of width and leaves alone a page still loading and a single short message set in the middle (an error page, a sign-in card).
- `long-page` judges app screens there: an `article`, `.ca-prose` or a page with a site footer may be long. `auditAlive` judges every page, as before.
- The audit renders 1920 px too (360, 390, 768, 1280, 1920): that is where the hole shows. `--viewports` narrows it.
- The dev overlay does not move the page: a Back that restores the scroll during a run keeps its position (#2219). `detect(window)` puts the scroll back as well.
