---
"@codeatlasdev/ui": minor
---

`siteHeader` (`@codeatlasdev/ui/static`) takes an inline SVG logo and a language list (#2081). `brand.logo: raw(svg)` writes the SVG in the brand link, hidden from screen readers with the brand name on the link, so a `fill="currentColor"` mark follows the header's text colour (an overlay header, a fullscreen menu). `languages: [{ label, href, lang, current }]` ends the nav with links that carry `hreflang` and `lang`, the current one marked `aria-current`, in a list named Language (Idioma in pt-BR).
