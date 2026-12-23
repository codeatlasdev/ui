---
"@codeatlasdev/ui": minor
---

AppShellLayout: a page scrolls and keeps the page gutter without a `PageShell`. A plain child of the shell was
clipped at the first screen with its text against the edges. `AppList`, `AppForm`, `AppSettings` and `PageShell`
keep their own scroll and gutter; `data-ca-page` on an app's element takes the whole region (a map, a board).

An app that added its own padding or scrolling around a plain page now gets both: remove its own, or put
`data-ca-page` on the wrapper to keep the old behaviour.
