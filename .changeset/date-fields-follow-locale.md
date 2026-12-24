---
"@codeatlasdev/ui": minor
---

`Calendar`, `RangeCalendar`, `DatePicker`, `DateRangePicker`, `DateField`, `MonthPicker`, `TimeField` and `TimePicker` follow the locale the app chose (`setLocale`, `I18nProvider`), like their labels. An app that chose none keeps `pt-BR` dates; 6.0 reads the active locale. A `locale` prop on a component still wins.

Behaviour change: an app whose chosen language is not `pt-BR` now reads its dates and times in that language.

Migration: v5-date-fields-chosen-locale
