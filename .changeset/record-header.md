---
"@codeatlasdev/ui": minor
---

`RecordHeader` is the header of one record inside a pane, such as a detail column, a drawer or a `MasterDetail` detail (#1839). It shows the human title as a heading and one `meta` line (status, version, date). The record's `id` appears in monospace beside a copy button. It also holds one `primary` action and a `more` menu ("More actions"). On a narrow pane the actions go under the title. Until now an app built this header itself: `Screen`, `PageShell` and `RouteHeader` head a page, not a region of it.
