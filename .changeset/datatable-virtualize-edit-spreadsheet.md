---
"@codeatlasdev/ui": minor
---

`@codeatlasdev/ui/table` (#775, #1121): `DataTable` gets `virtualize` (renders only the rows in view, with spacer rows, `aria-rowcount` and `aria-rowindex`; simple mode scrolls every row instead of paging, controlled mode windows each page) and in-place cell editing (`meta.editable: 'text' | 'number'` with `onCellEdit`, which reports `{ row, rowId, column, value, previous }`; a returned string refuses the value). New `SpreadsheetGrid`: an ARIA grid edited like a spreadsheet, with arrow, Home, End and Page keys, Enter or F2 to edit, Tab to advance, Shift to extend the selection, Delete to clear, copy and paste of tab-separated blocks, and one `onChange` per gesture.
