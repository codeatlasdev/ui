---
"@codeatlasdev/ui": patch
---

PropertyRow: an editable row is as tall as a read-only one (#1839). The edit button took the full row height inside the row's padding, so in a compact `PropertyList` a read-only row measured 32 px and an editable one 40 px (36 and 44 when comfortable), and a mixed list had two row heights. The button now spans the row's padding: every row has the list's height, and the whole height is the button's hit area.
