---
"@codeatlasdev/ui": minor
---

Field text size follows the theme on desktop (#1903).
- `components.field.fontSize` and `fontSizeSm` set the text of every field. A desktop app whose UI text is 13px passes `fontSize: "13px"`, and `size="sm"` fields stop reading at 9.75px. Both keep the iOS 16px floor.
- That floor (`--ca-input-font-floor` and the `base.css` guard on native fields) now applies under a coarse pointer only. A narrow desktop window was forced to 16px even though it has no zoom to prevent. Phones and tablets are coarse and stay protected.
