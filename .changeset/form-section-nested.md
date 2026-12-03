---
"@codeatlasdev/ui": patch
---

`FormSection` inside another `FormSection` (a field grid under an avatar row) no longer draws a second card: it takes no surface, border, padding or blur of its own (`.ca-form-section--nested`), and its fields line up with the outer section's content.
