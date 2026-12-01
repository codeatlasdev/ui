export type CalendarView = "month" | "week" | "day" | "agenda";

export type EventColor = "brand" | "success" | "warning" | "error" | "info" | "neutral";

/**
 * An event as data. A timed event is two instants (`Date` or an ISO string with an offset or `Z`);
 * an all-day event is two calendar days, `"2026-11-30"` or a `Date` read in the calendar's time zone,
 * the end day included.
 */
export interface CalendarEvent {
	id: string;
	title: string;
	start: Date | string;
	/** Timed: default one hour after `start`. All day: default the start day. */
	end?: Date | string;
	allDay?: boolean;
	color?: EventColor;
	/** Plain text shown in the agenda and as the tooltip. */
	description?: string;
	/** Cannot be moved or resized, whatever `editable` says. */
	readonly?: boolean;
}

/** What `onEventChange` and `events` receive after a move or a resize: the same event, new times in the form it came in. */
export type EventTimes = Pick<CalendarEvent, "start" | "end">;
