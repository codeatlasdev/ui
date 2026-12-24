---
"@codeatlasdev/ui": minor
---

`Calendar`, `RangeCalendar`, `DatePicker` and `DateRangePicker` take `weekStartsOn="locale"` for the first day of the week of the locale. The default stays Monday.

Month headings raise only the first letter ("Março de 2026"), and screen readers hear the date and time parts in the app's language.

Behaviour change: the month heading and the names of the segments.

Migration: v5-month-heading-case, v5-date-fields-chosen-locale
