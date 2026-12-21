---
"@codeatlasdev/ui": minor
---

`IconButton shape="round"` (#1830): the button is a circle, for header tools such as search, filters and more. A round `ghost` button that opens a menu or panel keeps its `--ca-action-selected` fill while `aria-expanded` is `true`; `Popover` and `DropdownMenu` triggers set that attribute for you. The default `shape="square"` is unchanged.
