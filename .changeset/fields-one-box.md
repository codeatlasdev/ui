---
"@codeatlasdev/ui": minor
---

Fields have a new box: a soft outline with a firm lower edge that keeps the 3:1 of WCAG 1.4.11, a hover on every field, a focus ring with a soft halo and an error that no longer looks like focus. Text prefixes, suffixes and number steppers sit on the field without boxes of their own, a read-only field stops looking editable, and a disabled one is lighter than the live ones. `variant="outlined"` or `components.field.variant: "outlined"` gives the full outline back. (#2414) A checked checkbox and radio take the colour of a switch that is on (`--ca-state-indicator`): in dark they were two oranges.
