// ─── Move and resize: new times in the form the event came in (Date or string) ───
import { type CalendarDate, fromDate } from "@internationalized/date";
import { MIN_DURATION, toSpan } from "./model.js";
import type { CalendarEvent, EventTimes } from "./types.js";

/** `d` in the form of `like`: a `Date` stays a `Date`, an ISO string an ISO string. */
const asInput = (like: Date | string, d: Date): Date | string =>
	typeof like === "string" ? d.toISOString() : d;

const asDay = (like: Date | string, day: CalendarDate, tz: string): Date | string =>
	typeof like === "string" ? day.toString() : day.toDate(tz);

/**
 * The event moved by `days` calendar days (the wall clock stays across a DST change) and `minutes`,
 * keeping its duration. An all-day event moves by days only.
 */
export function shiftEvent(
	event: CalendarEvent,
	tz: string,
	days: number,
	minutes: number
): EventTimes {
	const span = toSpan(event, tz);
	if (span.allDay) {
		return {
			start: asDay(event.start, span.startDay.add({ days }), tz),
			end: asDay(event.end ?? event.start, span.endDay.add({ days }), tz),
		};
	}
	const start = fromDate(span.start, tz).add({ days }).add({ minutes }).toDate();
	const end = new Date(start.getTime() + (span.end.getTime() - span.start.getTime()));
	return { start: asInput(event.start, start), end: asInput(event.end ?? event.start, end) };
}

/** The end moved by `minutes`, no earlier than `MIN_DURATION` after the start. `undefined` for an all-day event. */
export function resizeEvent(
	event: CalendarEvent,
	tz: string,
	minutes: number
): EventTimes | undefined {
	const span = toSpan(event, tz);
	if (span.allDay) return undefined;
	const floor = span.start.getTime() + MIN_DURATION * 60_000;
	const end = new Date(Math.max(floor, span.end.getTime() + minutes * 60_000));
	return { start: event.start, end: asInput(event.end ?? event.start, end) };
}
