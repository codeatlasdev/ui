---
"@codeatlasdev/ui": patch
---

`AppShellLayout` measures the header it shows (#2213, #2212). `--ca-shell-inset-top` is the real height of the built-in header, or of your own `header` and `mobileHeader` snippets, also when a title wraps at 200% text; sticky heads and full-height screens rest right below it. With `scroll="document"` the page's `scroll-padding` clears it too, so a focused field never stops under a tall header.

A route that no module matches lights no tab in the bottom navigation and no item in the sidebar (#2214). On a phone the bar has no title there, and the page keeps its own, beside its icon tile instead of under it.
