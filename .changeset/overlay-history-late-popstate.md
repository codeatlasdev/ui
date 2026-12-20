---
"@codeatlasdev/ui": patch
---

Overlay history: a layer opened in the same handler that closes another one now stays open (#1843). Example: a `Sheet` button that closes the sheet and opens a `Dialog`. In Chromium and Android (the Navigation API path), the `popstate` of the sheet's own close arrived after the dialog had opened, was read as Back, and closed the dialog. The person tapped, the sheet closed, and nothing opened. Now the bridge recognises the traversal it started, keeps the dialog, and gives it its own history entry, so Back closes the dialog only.
