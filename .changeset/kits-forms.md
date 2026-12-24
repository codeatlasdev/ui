---
"@codeatlasdev/ui": minor
---

`Slider` takes `showValue`, `format` and `description`, and draws its `label` with `hideLabel={false}` (by default `label` only names the thumb, as before). `CheckboxGroup` takes `label` and `readonly` and links each description. A search step takes `suggestions` and `onpick` (#2542, #2507, #2536).

Behaviour change: a press anywhere on a `CheckboxGroup` row toggles it.

Migration: v5-checkbox-group-rows
