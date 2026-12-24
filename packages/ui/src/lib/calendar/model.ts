// ─── EventCalendar model: pure functions over events, days and zones (no Svelte, no DOM) ───
import {
	type CalendarDate,
	fromDate,
	getDayOfWeek,
	parseDate,
	toCalendarDate,
	toZoned,
	type ZonedDateTime,
} from "@internationalized/date";
import type { CalendarEvent, CalendarView } from "./types.js";

export type WeekStart = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const DAY_MIN = 1440;
/** Shortest a timed event can be, minutes (a resize stops here). */
export const MIN_DURATION = 15;
/** An event shorter than this still takes this much room in a column, so it can be read and grabbed. */
const MIN_VISUAL = 30;

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** An event resolved to calendar days and minutes in one time zone. */
export interface Span {
	event: CalendarEvent;
	allDay: boolean;
	startDay: CalendarDate;
	/** Last day it covers, inclusive. */
	endDay: CalendarDate;
	/** Minute of `startDay` it starts at (0 all day). */
	startMin: number;
	/** Minute of `endDay` it ends at (1440 all day, or when it ends at midnight). */
	endMin: number;
	start: Date;
	end: Date;
}

/** The part of a span that falls on one day. */
export interface Segment {
	span: Span;
	day: CalendarDate;
	startMin: number;
	endMin: number;
	/** The event starts here (it does not continue from the day before). */
	first: boolean;
	/** The event ends here. */
	last: boolean;
}

export interface Placed {
	seg: Segment;
	lane: number;
	/** Lanes the cluster of overlapping events shares: the width of each is `1 / lanes`. */
	lanes: number;
}

const minuteOfDay = (z: ZonedDateTime) => z.hour * 60 + z.minute;

/** A day from `"YYYY-MM-DD"` (never moved by a zone) or from an instant read in `tz`. */
export function parseDay(v: Date | string, tz: string): CalendarDate {
	if (typeof v === "string" && ISO_DAY.test(v)) return parseDate(v);
	return toCalendarDate(fromDate(new Date(v), tz));
}

export function toSpan(event: CalendarEvent, tz: string): Span {
	if (event.allDay) {
		const startDay = parseDay(event.start, tz);
		const parsed = event.end === undefined ? startDay : parseDay(event.end, tz);
		const endDay = parsed.compare(startDay) < 0 ? startDay : parsed;
		return {
			event,
			allDay: true,
			startDay,
			endDay,
			startMin: 0,
			endMin: DAY_MIN,
			start: toZoned(startDay, tz).toDate(),
			end: toZoned(endDay.add({ days: 1 }), tz).toDate(),
		};
	}
	const s = fromDate(new Date(event.start), tz);
	let e = event.end === undefined ? s.add({ hours: 1 }) : fromDate(new Date(event.end), tz);
	if (e.compare(s) <= 0) e = s.add({ minutes: MIN_DURATION });
	const startDay = toCalendarDate(s);
	let endDay = toCalendarDate(e);
	let endMin = minuteOfDay(e);
	if (endMin === 0 && endDay.compare(startDay) > 0) {
		endDay = endDay.subtract({ days: 1 });
		endMin = DAY_MIN;
	}
	return {
		event,
		allDay: false,
		startDay,
		endDay,
		startMin: minuteOfDay(s),
		endMin,
		start: s.toDate(),
		end: e.toDate(),
	};
}

/** Segments of `spans` on `day`, all-day first, then by start, the longer first. */
export function segmentsOn(spans: readonly Span[], day: CalendarDate): Segment[] {
	const out: Segment[] = [];
	for (const span of spans) {
		if (day.compare(span.startDay) < 0 || day.compare(span.endDay) > 0) continue;
		const first = day.compare(span.startDay) === 0;
		const last = day.compare(span.endDay) === 0;
		out.push({
			span,
			day,
			first,
			last,
			startMin: first ? span.startMin : 0,
			endMin: last ? span.endMin : DAY_MIN,
		});
	}
	return out.sort(
		(a, b) =>
			Number(b.span.allDay) - Number(a.span.allDay) ||
			a.startMin - b.startMin ||
			b.endMin - a.endMin ||
			a.span.event.id.localeCompare(b.span.event.id)
	);
}

/** Side-by-side lanes for the overlapping segments of one day column. */
export function layoutLanes(segments: readonly Segment[]): Placed[] {
	const sorted = [...segments].sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);
	const out: Placed[] = [];
	let cluster: Placed[] = [];
	let laneEnds: number[] = [];
	let clusterEnd = -1;
	const flush = () => {
		for (const p of cluster) out.push(Object.assign(p, { lanes: laneEnds.length }));
		cluster = [];
		laneEnds = [];
	};
	for (const seg of sorted) {
		if (seg.startMin >= clusterEnd) flush();
		const end = Math.max(seg.endMin, seg.startMin + MIN_VISUAL);
		let lane = laneEnds.findIndex((le) => le <= seg.startMin);
		if (lane < 0) lane = laneEnds.length;
		laneEnds[lane] = end;
		cluster.push({ seg, lane, lanes: 1 });
		clusterEnd = Math.max(clusterEnd, end);
	}
	flush();
	return out;
}

/** First day of the week of `day`. */
export function weekStart(day: CalendarDate, weekStartsOn: WeekStart): CalendarDate {
	return day.subtract({ days: (getDayOfWeek(day, "en-US") - weekStartsOn + 7) % 7 });
}

/** The days a view shows, ends included. Month: whole weeks. Agenda: the month. */
export function viewRange(
	view: CalendarView,
	anchor: CalendarDate,
	weekStartsOn: WeekStart
): { start: CalendarDate; end: CalendarDate } {
	if (view === "day") return { start: anchor, end: anchor };
	if (view === "week") {
		const start = weekStart(anchor, weekStartsOn);
		return { start, end: start.add({ days: 6 }) };
	}
	const first = anchor.set({ day: 1 });
	const last = first.add({ months: 1 }).subtract({ days: 1 });
	if (view === "agenda") return { start: first, end: last };
	return {
		start: weekStart(first, weekStartsOn),
		end: weekStart(last, weekStartsOn).add({ days: 6 }),
	};
}

export function eachDay(start: CalendarDate, end: CalendarDate): CalendarDate[] {
	const out: CalendarDate[] = [];
	for (let d = start; d.compare(end) <= 0; d = d.add({ days: 1 })) out.push(d);
	return out;
}

/** One step back (-1) or forward (1) in the unit of the view. */
export function stepAnchor(view: CalendarView, anchor: CalendarDate, dir: -1 | 1): CalendarDate {
	if (view === "day") return anchor.add({ days: dir });
	if (view === "week") return anchor.add({ days: 7 * dir });
	return anchor.add({ months: dir });
}

export function daysBetween(a: CalendarDate, b: CalendarDate): number {
	return Math.round((b.toDate("UTC").getTime() - a.toDate("UTC").getTime()) / 86_400_000);
}

/** The instant of a wall-clock minute of `day` in `tz` (1440 is the next midnight). */
export function slotInstant(day: CalendarDate, minute: number, tz: string): Date {
	const base = minute >= DAY_MIN ? day.add({ days: 1 }) : day;
	const m = minute >= DAY_MIN ? 0 : minute;
	return toZoned(base, tz)
		.set({ hour: Math.floor(m / 60), minute: m % 60 })
		.toDate();
}
