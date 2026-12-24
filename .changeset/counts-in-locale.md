---
"@codeatlasdev/ui": patch
---

`Kanban` totals and limits, and a numeric `PageShell` `count`, are written with the app's locale separators (`12,873`) (#2617).

Behaviour change: a test that read `12873` in a board or page title now finds `12,873`.

Migration: v5-counts-in-locale
