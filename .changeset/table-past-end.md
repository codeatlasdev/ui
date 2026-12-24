---
"@codeatlasdev/ui": patch
---

`DataTable` moves to the last page instead of showing "No records" past the end. A server table calls `onPaginationChange` with `{ replace: true }`.
