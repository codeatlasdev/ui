---
"@codeatlasdev/ui": major
---

Alive UI (#1003). `auditAlive` (`@codeatlasdev/ui/testing`) runs the alive detectors (stretched card, lonely KPI, repeated empty states, label measure, long connector, row alignment, proportional digits, empty band) plus R2 (no empty area over a third of the first desktop screen) and R10 (a page of at most 2.5 screens). `codeatlas-ui lint` adds `motion`: `transition: all` and a transition or finite animation over 300ms.

Migration: v5-lint-motion
