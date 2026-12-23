---
"@codeatlasdev/ui": patch
---

On a phone (#2779):

- `DocsHeader` search opens with the cursor in the field and the keyboard up. Any dialog opened with `primeKeyboard()` does.
- The phone menu of `DocsHeader` and `DocsShell` opens at the current page.
- "On this page" of `DocsShell` stays under the header while you read.
- The sort field of `DataTable` cards is 16px under a touch pointer, so iOS does not zoom into it.
- `bridgeOverlaysToHistory()`: a link in a menu that closes it no longer races the menu's history entry. In Safari, Back could skip the page the link was on.
