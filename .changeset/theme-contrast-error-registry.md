---
"@codeatlasdev/ui": minor
---

Theme: `contrast: "error"` in the theme options fails the build (`caThemePlugin`, `caUI`) when a hand-set colour role is under WCAG AA, with one error that names every pair, scheme and measured ratio; the default `"warn"` keeps printing. The pairs the kit guarantees (text, brand, status, disabled, focus, control edge, tooltip, increased contrast) are now one registry measured in every built-in preset and a brand preset, light and dark, and listed on the accessibility page. A public colour token with no pair fails the suite unless it is marked decorative.
