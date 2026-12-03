---
"@codeatlasdev/ui": patch
---

`LargeTitleHeader` now works with `PageShell`, `AppList`, `AppForm` and `AppSettings`: on a phone their `<h1>` was hidden behind the bar (which starts without a title under a large title), so the page showed no title at all. Under a `LargeTitleHeader` the `<h1>` stays on the page at `--ca-font-size-h2` and moves to the bar once it scrolls away. `--ca-shell-title-size` sets that size.
