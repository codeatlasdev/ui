---
"@codeatlasdev/ui": patch
---

`CommandPalette`, `DocsSearch` and the `RichTextEditor` variable list mark their active option with `data-highlighted`, so under the keyboard it is the same solid highlight as `Select` and `Combobox` (a fill in `--ca-focus-ring`, the label in `--ca-focus-ring-contrast`) instead of a faint tint. With a pointer they keep their soft hover fill.
