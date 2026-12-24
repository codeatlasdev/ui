---
"@codeatlasdev/ui": patch
---

On an iPhone nothing of the page behind shows while the keyboard opens or closes over a `MasterDetail` detail, a `MobilePane`, a `Sheet`, a `Drawer` or a full-screen `Dialog`, and the pane and the bottom bar are back as soon as the field loses the focus. The room for the home indicator is made once: a composer or a bar with its own `--ca-safe-bottom` inside a `MasterDetail` detail or a `MobilePane` no longer adds it again. The rows of an open `Select` or `Combobox` are 44 px tall on a touch screen.
