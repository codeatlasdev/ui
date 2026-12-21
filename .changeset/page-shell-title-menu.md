---
"@codeatlasdev/ui": minor
---

`PageShell titleMenu` (#1830): menu items behind a quiet round chevron right after the title, to pick the pipeline, board or section the page shows. The chevron is named "{title} options" (localized; override with `titleMenuLabel`) and keeps its fill while the menu is open. Internally, the title block, actions row and filters of `PageShell` are now their own files; rendered output is unchanged.
