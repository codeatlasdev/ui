// ─── Drop zones of the calendar: ids, and where the arrow keys go while an event is lifted ───
import { type CalendarDate, parseDate } from "@internationalized/date";
import { DAY_MIN } from "./model.js";

type Arrow = "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight";
type Range = { start: CalendarDate; end: CalendarDate };

/** A whole day: a month cell or the all-day row of a time grid. */
export const dayZone = (day: CalendarDate) => `d:${day}`;
/** A slot of a time grid column: the minute it starts at. */
export const slotZone = (day: CalendarDate, minute: number) => `s:${day}:${minute}`;

export function parseZone(id: string): { day: CalendarDate; minute?: number } | undefined {
	const [kind, day, minute] = id.split(":");
	if (kind !== "d" && kind !== "s") return undefined;
	return { day: parseDate(day), minute: kind === "s" ? Number(minute) : undefined };
}

const inside = (day: CalendarDate, r: Range) =>
	day.compare(r.start) >= 0 && day.compare(r.end) <= 0;

/** Month: left and right a day, up and down a week. Stays in the visible weeks. */
export function monthStep(day: CalendarDate, key: Arrow, range: Range): string | undefined {
	const days = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[key];
	const to = day.add({ days });
	return inside(to, range) ? dayZone(to) : undefined;
}

/**
 * Time grid: left and right a day, up and down a slot. The all-day row (`minute` undefined) sits above
 * the first slot.
 */
export function gridStep(
	day: CalendarDate,
	minute: number | undefined,
	key: Arrow,
	slot: number,
	range: Range
): string | undefined {
	if (key === "ArrowLeft" || key === "ArrowRight") {
		const to = day.add({ days: key === "ArrowLeft" ? -1 : 1 });
		if (!inside(to, range)) return undefined;
		return minute === undefined ? dayZone(to) : slotZone(to, minute);
	}
	if (key === "ArrowUp") {
		if (minute === undefined) return undefined;
		return minute === 0 ? dayZone(day) : slotZone(day, minute - slot);
	}
	if (minute === undefined) return slotZone(day, 0);
	return minute + slot >= DAY_MIN ? undefined : slotZone(day, minute + slot);
}
