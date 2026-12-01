// ─── EventCalendar text: titles and times through Intl, in the calendar's locale and zone ───
import type { CalendarDate } from "@internationalized/date";
import { toZoned } from "@internationalized/date";
import type { Segment, Span } from "./model.js";
import type { CalendarView } from "./types.js";

const cache = new Map<string, Intl.DateTimeFormat>();

function formatter(locale: string, tz: string, o: Intl.DateTimeFormatOptions) {
	const key = `${locale}|${tz}|${JSON.stringify(o)}`;
	const hit = cache.get(key);
	if (hit) return hit;
	const f = new Intl.DateTimeFormat(locale, { ...o, timeZone: tz });
	cache.set(key, f);
	return f;
}

/** A calendar day formatted in `tz` (read at its midnight there, so the zone never moves the day). */
export function fmtDay(
	day: CalendarDate,
	locale: string,
	tz: string,
	o: Intl.DateTimeFormatOptions
) {
	return formatter(locale, tz, o).format(toZoned(day, tz).toDate());
}

export const fmtTime = (d: Date, locale: string, tz: string) =>
	formatter(locale, tz, { hour: "numeric", minute: "2-digit" }).format(d);

/** "Monday, November 30, 2026" */
export const longDay = (day: CalendarDate, locale: string, tz: string) =>
	fmtDay(day, locale, tz, { weekday: "long", day: "numeric", month: "long", year: "numeric" });

/** The heading of a view: the month, the week range or the day. */
export function titleFor(
	view: CalendarView,
	anchor: CalendarDate,
	range: { start: CalendarDate; end: CalendarDate },
	locale: string,
	tz: string
): string {
	if (view === "day") return longDay(anchor, locale, tz);
	if (view === "week") {
		const f = formatter(locale, tz, { day: "numeric", month: "short", year: "numeric" });
		return f.formatRange(toZoned(range.start, tz).toDate(), toZoned(range.end, tz).toDate());
	}
	return fmtDay(anchor, locale, tz, { month: "long", year: "numeric" });
}

/** "9:00 AM – 10:30 AM" for the part of the event on that day (just the start for a timed event that continues). */
export function timeRange(seg: Segment, locale: string, tz: string): string {
	const { span } = seg;
	if (span.allDay) return "";
	const from = seg.first ? fmtTime(span.start, locale, tz) : "";
	const to = seg.last ? fmtTime(span.end, locale, tz) : "";
	return from && to ? `${from} – ${to}` : from || to;
}

/** Where an event now sits, for the announcement after a move: "Tue, Dec 1, 9:00 AM" (a day for all day). */
export function whenLabel(span: Span, locale: string, tz: string): string {
	if (span.allDay) return longDay(span.startDay, locale, tz);
	const day = fmtDay(span.startDay, locale, tz, {
		weekday: "short",
		day: "numeric",
		month: "short",
	});
	return `${day}, ${fmtTime(span.start, locale, tz)}`;
}

/** "9 AM": the label of an hour line. */
export const fmtHour = (d: Date, locale: string, tz: string) =>
	formatter(locale, tz, { hour: "numeric" }).format(d);
