---
"@codeatlasdev/ui": minor
---

`StepList` and `StepWizard` lists can save each item: `onadd` / `onupdate` / `onremove` lock the form while they run, show a rejection's message and keep what was typed. New: `custom` fields (`fieldInput` snippet), `fields` that follow the item being typed, `draftExtra` and `rowExtra` snippets, a field `hint`, and `optional` on steps and fields (marked "(optional)").

A step also takes `onleave`, run when Continue leaves it: it may be async, and a rejection keeps the person on the step with its message.
