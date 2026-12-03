---
"@codeatlasdev/ui": patch
---

Phone fixes: `PageShell` keeps a lone ghost action at its natural size at the end of the header (it no longer spans the screen as a centred word). The `optical-center` detector measures a label with an icon stacked above or below it (a bottom-bar tab) as one unit: the icon and label together must sit in the middle of the control.
