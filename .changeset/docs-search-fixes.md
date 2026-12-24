---
"@codeatlasdev/ui": minor
---

Docs search: the default placeholder and hint no longer name another product, and `DocsShell` and `DocsHeader` take your own with `searchText`. A search with no results is tried again with typos read. After picking a result, focus goes to the section or the main content. On touch, closing a search or a sheet opened after `primeKeyboard()` gives focus back to the button that opened it.
