---
"@codeatlasdev/ui": minor
---

`EditableList` covers three more settings lists (#1827):

- `draft(afterId?)` + `oncreate(item, afterId?)`: Add opens a new item in the panel before it exists, with Cancel and Save. Use it when the server requires fields. Save awaits `oncreate`; a rejection keeps the panel open with an error.
- `onedit(item)`: the row name and the menu's Edit call your own editor (a dialog with a bigger form) instead of the panel.
- `scroll="page"`: no inner scroller on a page that already scrolls, so the wheel no longer gets trapped at the list's end. The header sticks under `--ca-sticky-top`.
