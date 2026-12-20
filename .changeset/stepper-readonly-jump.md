---
"@codeatlasdev/ui": minor
---

`Stepper` takes `readonly` and `onselect` (#1824).
- `readonly` shows the steps as a plain list, with the same look and no buttons, for an overview or an explainer. A screen reader reads each step with its number and whether it is done.
- In `compact` orientation the current label now opens a menu of the steps. The done steps and the current one can be chosen and the later ones are disabled, so a keyboard user on a phone can go back.
- `onselect(index)` runs after `current` changes.

A step bubble no longer sets its own `cursor` (the reset gives it to the button).
