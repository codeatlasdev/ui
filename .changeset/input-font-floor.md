---
"@codeatlasdev/ui": minor
---

Fields keep iOS Safari from zooming on focus with any root font size: `MessageComposer`, `RichTextEditor`, `CommandPalette`, `QtyStepper`, `StepSearch` and `StepWizard` floor their text at 16px on touch and narrow screens, like `TextField` (#1840). The floor is one token, `--ca-input-font-floor` (0 on desktop, 16px under a coarse pointer or below 900px): a field with its own size reads `max(var(--ca-input-font-floor), var(--ca-font-size-…))`; `--ca-input-font-size` and a preset's `inputFontSize` use it too. `lint:tokens` now flags a field that reads a type-scale token without the floor.
