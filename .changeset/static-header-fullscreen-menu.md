---
"@codeatlasdev/ui": minor
---

`siteHeader({ menu: "fullscreen" })` from `@codeatlasdev/ui/static` (part of #1837): below 900px the open menu covers the screen under the bar in a dark ink (`--ca-mk-media-ink`), the bar turns dark with it, rows are 64px tall in a larger type with dividers, and the current page is underlined. It stays a native `<details>`, so it works with scripts off, and an `overlay` header returns to transparent when the menu closes. Desktop is unchanged. The header carries `data-menu="fullscreen"`.
