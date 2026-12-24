import { type DateValue, parseTime, toCalendarDateTime } from "@internationalized/date";
import { hasTime } from "./date-utils.js";

/**
 * A day picked in the calendar as a date and time (#2830): `time` (`"09:00"`) when given, else the time it already
 * has, else midnight.
 */
export function withTime(day: DateValue, time: string | undefined): DateValue {
	if (!time) return hasTime(day) ? day : toCalendarDateTime(day);
	const at = parseTime(time);
	return hasTime(day)
		? day.set({ hour: at.hour, minute: at.minute, second: at.second })
		: toCalendarDateTime(day, at);
}
