---
"@codeatlasdev/ui": minor
---

Focus, second pass. An unchecked `Checkbox`, a `RadioGroup` radio or card, a `ChipGroup` chip and a clickable `Chip` draw one edge: the border takes the ring colour and the ring sits flush on it, with no gap. A checked checkbox is filled with the ring colour and keeps the gap. Under the keyboard, an option of a list (`Select`, `Combobox`, `CommandPalette`, a listbox of your own) or a menu item is now a solid fill in the ring colour with its label in the new `--ca-focus-ring-contrast` (>= 4.5:1 in every preset and scheme), instead of a 7.5% tint; with a pointer it keeps the soft hover fill. A scroll region made focusable by `scrollFocusable` (`data-ca-scroller`) draws its ring inside, where its overflow cannot clip it. `data-ca-edge` now recolours the border itself: a bordered control of your own only adds the attribute.
