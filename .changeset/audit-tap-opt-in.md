---
"@codeatlasdev/ui": minor
---

A baseline of `codeatlas-ui audit` knows a finding by the element it is on, not by its position (#2661). One list added at the top of a page made 40 of 44 old findings new; it now makes none. A width added to `--viewports` later no longer makes old debt new either. Files of 5.1 are still read, and the report says how to renew them. Each finding of the JSON report has `element` (`button "Save"`), and the SARIF fingerprint is `codeatlasAuditKey/v2`.

`codeatlas-ui audit` and `audit_screen` no longer press buttons on your running app unless you ask (#2658). They pressed any button, "Delete project" included, to check where focus went. The check is now `--tap` (`tap: true` in `audit_screen`): it never presses a control in a form or one that deletes, discards or signs out, no request that writes reaches the server, and the report lists what was pressed and what was stopped. `detect()` skips the same controls. `--no-tap` is still accepted.
