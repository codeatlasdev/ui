---
"@codeatlasdev/ui": patch
---

`Toaster` stacks above an open on-screen keyboard (iOS keeps the layout viewport full height, so a toast at the bottom sat behind the keyboard). The mobile guide documents the floating-layer contract: the `--ca-z-*` scale, `--ca-shell-inset-bottom`, and `data-ca-keyboard` / `--ca-viewport-gap` to yield to the keyboard (#1108).
