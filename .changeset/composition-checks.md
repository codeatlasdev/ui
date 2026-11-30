---
"@codeatlasdev/ui": major
---

Composition checks (#1084). `auditLayout({ composition: true })` (`@codeatlasdev/ui/testing`) reads the whole page scrolled to the end: no empty band over 160px on a phone (240px on a desktop) between content, no control left under a fixed bar or the unsafe area at either end of the scroll, and no text or control closer than 12px to the viewport side. `codeatlas-ui lint` adds `screen-floor`: a minimum height of a screen minus something, or a fraction of a screen, which reserves blank space under short content.

Migration: v5-lint-screen-floor
