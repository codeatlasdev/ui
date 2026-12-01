---
"@codeatlasdev/ui": minor
---

New `EventCalendar` in the `@codeatlasdev/ui/calendar` subpath (#774): month, week, day and agenda views over events as data (`{ id, title, start, end?, allDay?, color?, readonly? }`, a `Date` or an ISO string), read in a `timeZone` and a `locale`. Events move to another day or slot and resize by pointer, touch or keyboard (Space lifts, arrows choose, Enter drops, Shift+Up/Down changes the end), through the `dnd` primitive, which gains `navigate` on a drop zone and `startZone` on a draggable (both optional). The month grid has one tab stop and the date-grid keys (arrows, Home, End, PageUp, PageDown); a cell lists `maxEventsPerDay` events and `+N more`.
