---
"@codeatlasdev/ui": minor
---

`codeatlas-ui audit` and `audit_screen` no longer press buttons on your running app unless you ask (#2658). They pressed any button, "Delete project" included, to check where focus went. The check is now `--tap` (`tap: true` in `audit_screen`): it never presses a control in a form or one that deletes, discards or signs out, no request that writes reaches the server, and the report lists what was pressed and what was stopped. `detect()` skips the same controls. `--no-tap` is still accepted.
