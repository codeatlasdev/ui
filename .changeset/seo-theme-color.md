---
"@codeatlasdev/ui": minor
---

A page can set its own browser-chrome color (#1838). Pass `themeColor` to `<Seo>` or to `seoHead()` in Astro: one color, or `{ light, dark }`. A typical case is a dark status bar over a dark hero on a light site. The page's value wins over the preset color and over the color sampled at the top edge, and it follows the resolved scheme. It also survives a `<ClientRouter />` navigation, and the next page without its own value gets the theme's color back. Until now the init script rewrote any `theme-color` a page wrote.
