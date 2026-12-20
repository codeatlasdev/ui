---
"@codeatlasdev/ui": patch
---

Two false positives of `detect` (`@codeatlasdev/ui/testing/detectors`, the dev audit): `repeated-empty` no longer counts the title, description and actions of one `EmptyState` as three empty states (#1905), and `status-as-action` no longer takes a panel whose class carries `pill`, `chip` or `badge` (a box with an overlay or landmark role, one holding controls, or one taller than three lines) for a status (#1868). Several empty states side by side and a chip as tall as the button beside it are still reported.
