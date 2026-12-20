---
"@codeatlasdev/ui": patch
---

`Slider`, `VirtualList`, `EmojiPicker`, `ComposerAttachment`, `ActivityStrip` and the date fields no longer write CSS declarations inline (#1918): runtime geometry is passed as a private custom property (`--_slider-pos`, `--_vl-y`, …) and applied by the component's own CSS, so an app rule on `.ca-slider__thumb`, `.ca-virtual-list__item` or `.ca-emoji__row` can override position and size like any other property. Rendering is unchanged.
