---
"@codeatlasdev/ui": minor
---

`@codeatlasdev/ui/static` covers a full marketing portal with no script.

- New entry `@codeatlasdev/ui/static/sections`: `breadcrumbs`, `timeline`, `facts`, `section` (default, muted and inverse bands; inverse is the dark theme scope) and `floatingLink`.
- New entry `@codeatlasdev/ui/static/carousel`: `carousel` and `enhanceCarousel()` (WAI-ARIA tabs, Pause/Play, no rotation under reduced motion, swipe).
- `.ca-mk-prose` in `styles/static.css` for marketing Markdown.
- `hero` takes a rich `title` (a `®` in `<sup>`) and `breadcrumbs` markup; `gallery` takes `columns`; `cardGrid` items take `badge` and `footer`; `contactCards` items take `image`; `teamGrid` members take `detail` (a native popover).
- `siteHeader({ overlay: true })` is transparent over the hero and solid past 24px of scroll, in CSS only.
- `StaticLink` takes `icon`, `hreflang` and `lang`; an icon-only social link keeps its name.
