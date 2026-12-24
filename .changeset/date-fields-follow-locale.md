---
"@codeatlasdev/ui": minor
---

`Calendar`, `RangeCalendar`, `DatePicker`, `DateRangePicker`, `DateField`, `MonthPicker`, `TimeField` and `TimePicker` now use the active locale, like their labels. The default is English (month/day/year, 12-hour clock), no longer `pt-BR`.

**If your app showed Portuguese dates without choosing a locale, choose one now:** `setLocale("pt-BR")` in a client-only app, or `<I18nProvider locale="pt-BR">` around the app when it renders on the server. A `locale` prop on a component still wins.
