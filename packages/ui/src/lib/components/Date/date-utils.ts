/**
 * Pure date helpers shared by the Date family (no Svelte, no DOM). Math and locale formatting
 * go through `@internationalized/date`; this file only adds the calendar-grid builder, the
 * comparison helpers and the localized segment placeholders.
 */
import {
	CalendarDate,
	CalendarDateTime,
	DateFormatter,
	type DateValue,
	endOfMonth,
	endOfYear,
	getDayOfWeek,
	getLocalTimeZone,
	parseDate,
	parseDateTime,
	parseZonedDateTime,
	startOfMonth,
	startOfYear,
	Time,
	toCalendar,
	toCalendarDate,
	ZonedDateTime,
} from "@internationalized/date";
import { dateFormatter } from "../../utils/intl.js";
import type { DateRangePresetId } from "./types.js";

export type WeekStart = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** A range with both ends set. */
export interface FullRange {
	start: DateValue;
	end: DateValue;
}

/* ── range presets (#1139) ─────────────────────────────────────── */

const lastDays = (t: CalendarDate, n: number): FullRange => ({
	start: t.subtract({ days: n - 1 }),
	end: t,
});

/** Built-in DateRangePicker presets, each a function of today. "Last N days" includes today. */
export const PRESET_RANGES: Record<DateRangePresetId, (today: CalendarDate) => FullRange> = {
	today: (t) => ({ start: t, end: t }),
	yesterday: (t) => lastDays(t.subtract({ days: 1 }), 1),
	last7Days: (t) => lastDays(t, 7),
	last30Days: (t) => lastDays(t, 30),
	last90Days: (t) => lastDays(t, 90),
	thisMonth: (t) => ({ start: startOfMonth(t), end: endOfMonth(t) }),
	lastMonth: (t) => {
		const m = t.subtract({ months: 1 });
		return { start: startOfMonth(m), end: endOfMonth(m) };
	},
	thisYear: (t) => ({ start: startOfYear(t), end: endOfYear(t) }),
};

/** The ids `presets={true}` lists, in order. */
export const DEFAULT_PRESETS: readonly DateRangePresetId[] = [
	"today",
	"last7Days",
	"last30Days",
	"thisMonth",
	"lastMonth",
];

/** A bound in the kind of `like`: a date-only end stays a `CalendarDate`. */
const boundLike = (bound: DateValue, like: DateValue) =>
	hasTime(like) ? bound : toCalendarDate(bound);

/**
 * `r` ordered and with both ends moved into [min, max]; `undefined` when it lies wholly outside
 * (the preset is then disabled).
 */
export function clampRange(r: FullRange, min?: DateValue, max?: DateValue): FullRange | undefined {
	let [start, end] = r.end.compare(r.start) < 0 ? [r.end, r.start] : [r.start, r.end];
	if ((min && end.compare(min) < 0) || (max && start.compare(max) > 0)) return undefined;
	if (min && start.compare(min) < 0) start = boundLike(min, start);
	if (max && end.compare(max) > 0) end = boundLike(max, end);
	return { start, end };
}

/* ── value helpers ─────────────────────────────────────────────── */

export function hasTime(v: DateValue): v is CalendarDateTime | ZonedDateTime {
	return v instanceof CalendarDateTime || v instanceof ZonedDateTime;
}

export function toJsDate(v: DateValue): Date {
	return v instanceof ZonedDateTime ? v.toDate() : v.toDate(getLocalTimeZone());
}

/** Calendar-day equality (ignores the time of day). */
export function sameDay(a: DateValue, b: DateValue): boolean {
	return a.year === b.year && a.month === b.month && a.day === b.day && a.era === b.era;
}

export function daysInMonth(v: DateValue): number {
	return v.set({ day: 100 }).day;
}

/** Parses the `data-value` string back into the same kind of value as `ref`. */
export function parseLike(str: string, ref: DateValue): DateValue {
	const parsed =
		ref instanceof ZonedDateTime
			? parseZonedDateTime(str)
			: ref instanceof CalendarDateTime
				? parseDateTime(str)
				: parseDate(str);
	return parsed.calendar !== ref.calendar ? toCalendar(parsed, ref.calendar) : parsed;
}

/** Today's date as a `CalendarDate`. */
export function todayDate(): CalendarDate {
	const d = new Date();
	return new CalendarDate(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

/**
 * Default placeholder of an empty field/calendar: today, clamped into [min, max]. A time
 * granularity yields a `CalendarDateTime` so segments for hours exist.
 */
export function defaultDate(opts: {
	value?: DateValue;
	granularity?: "day" | "hour" | "minute" | "second";
	minValue?: DateValue;
	maxValue?: DateValue;
}): DateValue {
	if (opts.value) return opts.value;
	let d = new Date();
	const tz = getLocalTimeZone();
	if (opts.minValue && d < opts.minValue.toDate(tz)) d = opts.minValue.toDate(tz);
	else if (opts.maxValue && d > opts.maxValue.toDate(tz)) d = opts.maxValue.toDate(tz);
	const [y, m, day] = [d.getFullYear(), d.getMonth() + 1, d.getDate()];
	return opts.granularity && opts.granularity !== "day"
		? new CalendarDateTime(y, m, day, 0, 0, 0)
		: new CalendarDate(y, m, day);
}

/* ── calendar grid ─────────────────────────────────────────────── */

export interface Month {
	value: DateValue;
	weeks: DateValue[][];
}

function createMonth(date: DateValue, weekStartsOn: WeekStart, fixedWeeks: boolean): Month {
	const first = startOfMonth(date);
	// day index with the week starting on `weekStartsOn`
	const lead = (getDayOfWeek(first, "en-US") - weekStartsOn + 7) % 7;
	const count = daysInMonth(date);
	let total = lead + count;
	total = Math.ceil(total / 7) * 7;
	if (fixedWeeks) total = 42;
	const start = first.subtract({ days: lead });
	const days: DateValue[] = [];
	for (let i = 0; i < total; i++) days.push(start.add({ days: i }));
	const weeks: DateValue[][] = [];
	for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
	return { value: date, weeks };
}

export function createMonths(
	date: DateValue,
	opts: { weekStartsOn: WeekStart; fixedWeeks: boolean; numberOfMonths: number }
): Month[] {
	const n = Math.max(1, opts.numberOfMonths);
	return Array.from({ length: n }, (_, i) =>
		createMonth(date.add({ months: i }), opts.weekStartsOn, opts.fixedWeeks)
	);
}

export function weekdayLabels(month: Month, locale: string): string[] {
	const f = new DateFormatter(locale, { weekday: "short" });
	return (month.weeks[0] ?? []).map((d) => f.format(toJsDate(d)));
}

/** "Março de 2026" / "Março - abril 2026": only the first letter is raised, never each word. */
export function headingFor(months: Month[], locale: string): string {
	if (!months.length) return "";
	const first = toJsDate(months[0].value);
	const last = toJsDate(months[months.length - 1].value);
	const mf = new DateFormatter(locale, { month: "long" });
	const yf = new DateFormatter(locale, { year: "numeric" });
	const [fy, ly] = [yf.format(first), yf.format(last)];
	const text =
		months.length === 1
			? new DateFormatter(locale, { month: "long", year: "numeric" }).format(first)
			: `${mf.format(first)}${fy === ly ? "" : ` ${fy}`} - ${mf.format(last)} ${ly}`;
	return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
}

/** Accessible name of a day button: "segunda-feira, 23 de fevereiro de 2026". */
export function dayLabel(date: DateValue, locale: string): string {
	return new DateFormatter(locale, {
		weekday: "long",
		month: "long",
		day: "numeric",
		year: "numeric",
	}).format(toJsDate(date));
}

/** "Selected Date" style long form used for screen-reader announcements. */
export function longDate(date: DateValue, locale: string): string {
	return dateFormatter(locale, { dateStyle: "long" }).format(toJsDate(date));
}

/* ── time helpers ──────────────────────────────────────────────── */

export function defaultHourCycle(locale: string): 12 | 24 {
	const parts = new Intl.DateTimeFormat(locale, { hour: "numeric" }).formatToParts(
		new Date("2023-01-01T13:00:00")
	);
	return parts.find((p) => p.type === "hour")?.value === "1" ? 12 : 24;
}

export function toTime(v: Time | CalendarDateTime | ZonedDateTime): Time {
	return v instanceof Time ? v : new Time(v.hour, v.minute, v.second, v.millisecond);
}

/* ── segment placeholders ──────────────────────────────────────── */

type Ph = { year: string; month: string; day: string };
const PLACEHOLDERS: Record<string, Ph> = {
	en: { year: "yyyy", month: "mm", day: "dd" },
	pt: { year: "aaaa", month: "mm", day: "dd" },
	es: { year: "aaaa", month: "mm", day: "dd" },
	fr: { year: "aaaa", month: "mm", day: "jj" },
	it: { year: "aaaa", month: "mm", day: "gg" },
	de: { year: "jjjj", month: "mm", day: "tt" },
	nl: { year: "jjjj", month: "mm", day: "dd" },
	ca: { year: "aaaa", month: "mm", day: "dd" },
	pl: { year: "rrrr", month: "mm", day: "dd" },
	cs: { year: "rrrr", month: "mm", day: "dd" },
	sk: { year: "rrrr", month: "mm", day: "dd" },
	ru: { year: "гггг", month: "мм", day: "дд" },
	uk: { year: "рррр", month: "мм", day: "дд" },
	bg: { year: "гггг", month: "мм", day: "дд" },
	sv: { year: "åååå", month: "mm", day: "dd" },
	da: { year: "åååå", month: "mm", day: "dd" },
	no: { year: "åååå", month: "mm", day: "dd" },
	nn: { year: "åååå", month: "mm", day: "dd" },
	fi: { year: "vvvv", month: "kk", day: "pp" },
	tr: { year: "yyyy", month: "aa", day: "gg" },
	hu: { year: "éééé", month: "hh", day: "nn" },
	ro: { year: "aaaa", month: "ll", day: "zz" },
	id: { year: "tttt", month: "bb", day: "hh" },
	ms: { year: "tttt", month: "mm", day: "hh" },
	hr: { year: "gggg", month: "mm", day: "dd" },
	sl: { year: "llll", month: "mm", day: "dd" },
	lt: { year: "mmmm", month: "mm", day: "dd" },
	lv: { year: "gggg", month: "mm", day: "dd" },
	ja: { year: " 年 ", month: "月", day: "日" },
	ko: { year: "연도", month: "월", day: "일" },
	"zh-CN": { year: "年", month: "月", day: "日" },
	"zh-TW": { year: "年", month: "月", day: "日" },
};

function language(locale: string): string {
	try {
		return new Intl.Locale(locale).language;
	} catch {
		return locale.split("-")[0];
	}
}

/** Placeholder text of an empty date/time segment (`dd`, `mm`, `aaaa`, `––`). */
export function placeholderFor(part: string, locale: string): string {
	if (part === "year" || part === "month" || part === "day") {
		const by = new Map(Object.entries(PLACEHOLDERS));
		const table = by.get(locale) ?? by.get(language(locale)) ?? PLACEHOLDERS.en;
		return table[part];
	}
	if (part === "hour" || part === "minute" || part === "second") return "––";
	return "";
}

/**
 * Moves focus to a picker popover's own active day, without scrolling the page (other calendars
 * may sit further down).
 */
export function focusOwnDay(content: HTMLElement): void {
	queueMicrotask(() => {
		const day =
			content.querySelector<HTMLElement>("[data-ca-day][data-focused]") ??
			content.querySelector<HTMLElement>("[data-ca-day]:not([data-disabled])");
		day?.focus({ preventScroll: true });
	});
}
