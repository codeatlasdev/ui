---
"@codeatlasdev/ui": minor
---

New `DisplayOptions` and `useDisplayOptions`: one round button with a 300px popover (a bottom sheet below 900px) for the layout, selects with a reverse toggle, switches and card property chips, a "modified" dot with an "Options changed" text, Reset and an optional Save as default, and `Mod+B` / `Shift+V` shortcuts that ignore text fields. The hook keeps the value per person (`<key>:<userId>`, `localStorage` or your `storage` adapter), checks it field by field when read, drops a stored value of another `version` and reports `modified` against `defaults` (which may be a getter).
