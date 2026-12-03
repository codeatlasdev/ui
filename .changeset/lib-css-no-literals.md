---
"@codeatlasdev/ui": minor
---

The component and sheet CSS of the library writes no colour, padding, size, radius or width out: each value is a `--ca-*` token or a named variable declared once on the component's root rule. The new variables are hooks listed in `docs/css-api.md`: on-media colours (`--ca-video-fg|bg`, `--ca-lightbox-fg|bg`, `--ca-story-fg|bg`, `--ca-video-card-fg|bg`, `--ca-stage-tile-fg|bg`), the dark a component mixes its scrims with (`--ca-chip-shade`, `--ca-btn-shade`, `--ca-audio-shade`, `--ca-bubble-shade`, `--ca-crop-shade`, `--ca-trackpreview-shade`), and the width or height limits that were literals (`--ca-tooltip-max-width`, `--ca-sheet-width`, `--ca-palette-width`, `--ca-combobox-max-height`, ...). Rendering is unchanged.
