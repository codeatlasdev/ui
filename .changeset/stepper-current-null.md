---
"@codeatlasdev/ui": minor
---

`Stepper` takes `current={null}` for a list with no position (#1839), such as a readonly explainer ("4 steps from zero to live"). Every step shows its number, and none is done or current. Until now `current` had to be a step index, so an explainer showed its first step as the current one. The `compact` orientation reads `null` as the first step.
