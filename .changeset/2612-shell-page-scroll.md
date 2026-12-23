---
"@codeatlasdev/ui": minor
---

AppShellLayout: a page scrolls without a `PageShell` (a plain child was clipped at the first screen).
`components: { page: { gutter: true } }` also gives it the page gutter; off by default, so an app that pads its own pages
keeps one gutter. `data-ca-page` on an app's element takes the whole region (a map, a board).
