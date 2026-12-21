---
"@codeatlasdev/ui": patch
---

`DisplayOptions` and the compact `Stepper` keep the focus ring (#2131). The `DisplayOptions` button and the controls of its popover (reverse, chips, "Reset", "Save as default") and the step menu of `Stepper orientation="compact"` reset themselves with `all: unset`, which also erased the page's `:focus-visible` outline: Tab onto them showed nothing. Every such button in the library (`Kanban`, `SortableList` and `EditableRow` included, which took the ring back by hand) now uses the bare button reset, so the core ring applies; size and look at rest are unchanged, and the step menu gets the pointer cursor. A new lint rule (`css-all-reset`, in the rules registry as `all-reset`) keeps `all:` out of the package CSS.
