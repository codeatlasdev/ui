---
"@codeatlasdev/ui": minor
---

`useFormat()` writes dates, numbers, money, percentages and relative times in the app's language, the one of `I18nProvider` or `setLocale` (#2278). The plain `formatDate` and `formatCurrency` write English unless they get a locale, so a Portuguese screen showed "Nov 28, 2026"; the recipes and the skill now use `useFormat`, and `codeatlas-ui check` reports a formatter with no locale in an app that has another language (`formatter-locale`).

`UserCell href`: the whole cell is the target of the link, 44px tall under a finger. `dead-area` lets a list of five rows or more leave half of the first screen free under its last row (#2278).
