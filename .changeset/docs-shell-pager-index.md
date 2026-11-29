---
"@codeatlasdev/ui": major
---

`DocsShell`: the pager stays the last block of the page on phones by default; `pagerPlacement="bar"` keeps the fixed bottom action bar (#1346). Below 1200px the page index is a strip docked under the header, edge to edge, its text on the article's edge, and the main's top padding is the one gap before the content; on a desktop the sidebar, the content and the index rail start at one height (#1348).

Migration: v5-docsshell-pager-inline
