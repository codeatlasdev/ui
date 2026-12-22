---
"@codeatlasdev/ui": minor
---

`MasterDetail layout="stack"` draws a space between the list and the detail (`--ca-md-gap`), and a detail taller than the screen scrolls inside it, with the list still in view (#2225).

`WorkspaceFrame`: Escape steps back. It closes an open side panel first and calls `onexit` next, and the focus stays in the workspace (#2234).

`SearchField shortcut` takes several keys, `shortcut={["/", "mod+k"]}`, and `CommandPalette` leaves a key the page already handled (#2229).

`Palette` from `canvas/flow` has its width outside `FlowEditor`, and fills the rail of a `WorkspaceFrame` with one border and one padding (#2226).

A `PropertyRow` with `actions` is as tall as the others (#2227). `VirtualList` calls `onatbottomchange(true)` together with a list swap, not a frame later (#2232).
