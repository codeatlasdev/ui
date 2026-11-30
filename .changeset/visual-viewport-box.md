---
"@codeatlasdev/ui": minor
---

Full-screen and bottom layers follow the visual viewport on iOS. The `viewport` store writes `--ca-app-h`, `--ca-app-top` and `--ca-viewport-gap` (CSS defaults before it runs, so the first paint does not jump) and `data-ca-keyboard`, and adds `viewport.keyboardOpen`, `height`, `offsetTop` and `gap`. A keyboard is a shrink of 120px or more (was a gap of 80px), so it stays open after iOS pans to its edge. `MobilePane`, `Dialog fullscreenBelow` and a full-bleed `Drawer` are the visual viewport box, without a second keyboard padding; `Sheet` and a bottom `Drawer` rest above a floating browser bar or the keyboard; `--ca-safe-bottom` is `0px` while a keyboard is up. Modal layers start the store (#1352, #1333, #1109).
