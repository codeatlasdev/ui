// ─── EventCalendar state: the view, the anchor day, the events as spans, and every edit ───
import {
	type CalendarDate,
	type DateValue,
	getLocalTimeZone,
	toCalendarDate,
	today as todayIn,
} from "@internationalized/date";
import type { eventCalendar } from "../i18n/groups/eventCalendar.js";
import type { MessagesOf } from "../i18n/state.svelte.js";
import { type Dnd, useDnd } from "../primitives/dnd.svelte.js";
import { announce } from "../utils/announce.js";
import { resizeEvent, shiftEvent } from "./edit.js";
import { fmtTime, titleFor, whenLabel } from "./format.js";
import {
	daysBetween,
	eachDay,
	type Span,
	segmentsOn,
	stepAnchor,
	toSpan,
	viewRange,
	type WeekStart,
} from "./model.js";
import type { CalendarEvent, CalendarView, EventTimes } from "./types.js";
import { parseZone } from "./zones.js";

/** What a lifted event carries: which event, the day it was grabbed on and the minute it was grabbed at. */
export interface DragData {
	eventId: string;
	day: CalendarDate;
	grab: { minute: number };
}

export interface CalendarOptions {
	events: () => CalendarEvent[];
	setEvents: (events: CalendarEvent[]) => void;
	view: () => CalendarView;
	setView: (view: CalendarView) => void;
	date: () => DateValue | undefined;
	setDate: (date: CalendarDate) => void;
	locale: () => string;
	timeZone: () => string | undefined;
	weekStartsOn: () => WeekStart;
	slotMinutes: () => number;
	editable: () => boolean;
	maxPerDay: () => number;
	t: () => MessagesOf<[typeof eventCalendar]>["eventCalendar"];
	onEventClick?: (event: CalendarEvent) => void;
	onSlotClick?: (slot: { start: Date; allDay: boolean }) => void;
	onEventChange?: (event: CalendarEvent, previous: CalendarEvent) => void;
}

export class EventCalendarState {
	readonly dnd: Dnd = useDnd();
	/** Current time, refreshed every minute by the component. */
	now = $state(new Date());
	readonly o: CalendarOptions;
	readonly tz: string;
	readonly view: CalendarView;
	readonly anchor: CalendarDate;
	readonly range: { start: CalendarDate; end: CalendarDate };
	readonly days: CalendarDate[];
	readonly today: CalendarDate;
	readonly title: string;
	readonly spans: Span[];

	// The derived values are assigned here, after `o`: a class field initializer would run before it.
	constructor(o: CalendarOptions) {
		this.o = o;
		this.tz = $derived(o.timeZone() ?? getLocalTimeZone());
		this.view = $derived(o.view());
		this.anchor = $derived(o.date() ? toCalendarDate(o.date() as DateValue) : todayIn(this.tz));
		this.range = $derived(viewRange(this.view, this.anchor, o.weekStartsOn()));
		this.days = $derived(eachDay(this.range.start, this.range.end));
		this.today = $derived(todayIn(this.tz));
		this.title = $derived(titleFor(this.view, this.anchor, this.range, o.locale(), this.tz));
		this.spans = $derived(
			o
				.events()
				.map((e) => toSpan(e, this.tz))
				.filter(
					(s) => s.endDay.compare(this.range.start) >= 0 && s.startDay.compare(this.range.end) <= 0
				)
		);
	}

	get locale() {
		return this.o.locale();
	}
	get slot() {
		return this.o.slotMinutes();
	}
	get t() {
		return this.o.t();
	}

	segments = (day: CalendarDate) => segmentsOn(this.spans, day);
	canEdit = (e: CalendarEvent) => this.o.editable() && !e.readonly;
	snap = (minute: number) => Math.floor(minute / this.slot) * this.slot;

	setView = (view: CalendarView) => {
		this.o.setView(view);
		announce(this.t.view + ": " + this.t[view]);
	};
	go = (dir: -1 | 1) => {
		const next = stepAnchor(this.view, this.anchor, dir);
		this.o.setDate(next);
		announce(
			titleFor(
				this.view,
				next,
				viewRange(this.view, next, this.o.weekStartsOn()),
				this.locale,
				this.tz
			)
		);
	};
	goToday = () => this.o.setDate(this.today);
	/** A day opened from a month cell: that day, in the day view. */
	openDay = (day: CalendarDate) => {
		this.o.setDate(day);
		this.o.setView("day");
	};
	open = (e: CalendarEvent) => this.o.onEventClick?.(e);
	clickSlot = (start: Date, allDay: boolean) => this.o.onSlotClick?.({ start, allDay });

	private commit(prev: CalendarEvent, times: EventTimes, say: (next: CalendarEvent) => string) {
		const next = { ...prev, ...times };
		this.o.setEvents(this.o.events().map((e) => (e === prev ? next : e)));
		this.o.onEventChange?.(next, prev);
		announce(say(next), "assertive");
	}

	/** An event dropped on a zone: moved by the days (and minutes, in a time grid) between where it was grabbed and the zone. */
	moveTo = (data: DragData, zoneId: string) => {
		const prev = this.o.events().find((e) => e.id === data.eventId);
		const zone = parseZone(zoneId);
		if (!prev || !zone || !this.canEdit(prev)) return;
		const span = toSpan(prev, this.tz);
		const days = daysBetween(data.day, zone.day);
		const minutes =
			zone.minute !== undefined && !span.allDay ? zone.minute - this.snap(data.grab.minute) : 0;
		if (!days && !minutes) return;
		this.commit(prev, shiftEvent(prev, this.tz, days, minutes), (next) =>
			this.t.moved(prev.title, whenLabel(toSpan(next, this.tz), this.locale, this.tz))
		);
	};

	/** The end of a timed event moved by `minutes`. */
	resizeBy = (prev: CalendarEvent, minutes: number) => {
		const times = resizeEvent(prev, this.tz, minutes);
		if (!times || !this.canEdit(prev)) return;
		const before = toSpan(prev, this.tz).end.getTime();
		if (toSpan({ ...prev, ...times }, this.tz).end.getTime() === before) return;
		this.commit(prev, times, (next) =>
			this.t.resized(prev.title, fmtTime(toSpan(next, this.tz).end, this.locale, this.tz))
		);
	};
}
