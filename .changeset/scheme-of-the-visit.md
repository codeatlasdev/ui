---
"@codeatlasdev/ui": minor
---

The audit measures the scheme it names (#2283). It only emulated the system preference, which a theme with `defaultScheme: "dark"` (the default) or `"light"` does not follow, so both visits measured the same scheme. `audit`, `audit_screen` and `defineAudit` now set the scheme as the user's choice. An app with such a theme can get new findings from the scheme that was never measured: fix them, write a new baseline, or pass `--schemes dark` when users have no other scheme. A page that looks the same in both says so. The notes of a route are now printed for a clean route and returned to an agent.
