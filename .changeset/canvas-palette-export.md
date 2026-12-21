---
"@codeatlasdev/ui": minor
---

`Palette` is exported from `@codeatlasdev/ui/canvas/flow` (#1835), so an editor built directly on `Canvas` can use the same rail as `FlowEditor`. It takes generic `items: { id, label, icon?, description? }[]` and calls `onadd(id)` on click, Enter or Space. A pointer drag carries the id as `dragType` data (default `application/x-ca-block`). `expanded` is bindable and `label` names the rail. `PaletteItem` is exported as a type. `FlowEditor` is unchanged.
