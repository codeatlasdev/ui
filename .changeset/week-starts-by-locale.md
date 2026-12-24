---
"@codeatlasdev/ui": minor
---

`Calendar`, `RangeCalendar`, `DatePicker` and `DateRangePicker` now start the week on the day of the locale. Weeks may now start on Sunday, for example in `en`, `en-US` and `pt-BR`; `en-GB`, `de` and `fr` keep Monday. To keep Monday everywhere, pass `weekStartsOn={1}`.

Month headings raise only the first letter ("Março de 2026"), and screen readers hear the date and time parts in the language of the field.
