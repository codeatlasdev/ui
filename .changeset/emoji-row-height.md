---
"@codeatlasdev/ui": patch
---

`EmojiPicker` inside `EmojiButton` no longer sizes its rows from the popover's scale-in (#1931): the cell and header heights come from the laid-out box (`ResizeObserver`), not the transformed one, so rows match the buttons and the scroll height is the same on every open. `VirtualList` measures its header the same way.
