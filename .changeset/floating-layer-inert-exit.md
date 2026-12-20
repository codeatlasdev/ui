---
"@codeatlasdev/ui": patch
---

A closing menu, popover, tooltip, listbox or date picker no longer catches presses during its exit animation (#1801): the floating layer is `inert` from the moment it starts closing, so a press lands on the control under it, focus cannot enter it and it leaves the accessibility tree, as a closing dialog already did. The date pickers' calendar (`DatePicker`, `DateRangePicker`, `TimePicker`, `MonthPicker`) now also hands Escape and outside presses to the layer below while it closes.
