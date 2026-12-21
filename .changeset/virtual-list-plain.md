---
"@codeatlasdev/ui": minor
---

`VirtualList variant="plain"` brings the same windowing to any long list, such as a log, a diff, a file tree or search results (#1804). Its rows are `div`s with no list semantics and no arrival announcements, `label` is optional and `follow` is off by default. `header` and `footer` snippets scroll with the rows, and `bind:scroller` gives the scrolling element. 100,000 lines keep about 25 rows in the DOM.

Fix: a header measured while the list is scrolled to the top no longer pushes the list down past it.
