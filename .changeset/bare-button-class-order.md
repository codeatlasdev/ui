---
"@codeatlasdev/ui": patch
---

Buttons on the bare reset name their own part first again (#2137). `Kanban`, `DisplayOptions`, `Stepper`, `PropertyList`, `EditableList`, `EditableRow` and `SortableList` listed the internal `ca-x-bare-button` as the first class, so `auditLayout` labelled the Kanban move button `button.ca-x-bare-button` instead of `button.ca-kanban__move`, and the fixed-bar dev warning could name the internal class. The internal class now comes last.
