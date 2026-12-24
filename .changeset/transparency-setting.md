---
"@codeatlasdev/ui": minor
---

`transparency`: a "reduce transparency" setting that is saved, applied before the first paint and follows the system until the person chooses. Import `@codeatlasdev/ui/styles/transparency.css` to use it; the 1px edge on former glass surfaces comes with that sheet, under the system settings too. Behaviour change: `prefers-contrast: more` now also makes surfaces opaque. To keep them translucent for one person, call `transparency.set(false)` (#2588).

Migration: v5-contrast-preference
