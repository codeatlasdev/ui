// ISO strings in and out of the date fields (#2717): an app with a JSON API keeps "2026-03-10", not `CalendarDate`.
// A field whose value is a string answers strings ("" when empty); a field given objects is as it always was.

import { type DateValue, parseDate, parseDateTime, toCalendarDate } from "@internationalized/date";
import { untrack } from "svelte";
import { devWarn } from "../../utils/dev-warn.js";

/** A date as the fields take it: a `DateValue`, or ISO text (`2026-03-10`, `2026-03-10T09:00`). */
export type DateInput = DateValue | string;

/** What a field answers: text when its value is text. */
export type DateOutput<V> = V extends string ? string : DateValue;

export function toDateValue(input: DateInput | undefined): DateValue | undefined {
	if (typeof input !== "string") return input;
	if (!input) return undefined;
	try {
		return input.includes("T") ? parseDateTime(input) : parseDate(input);
	} catch {
		devWarn(
			`date-text:${input}`,
			`"${input}" is not an ISO date: pass "YYYY-MM-DD" (or "YYYY-MM-DDTHH:mm" with granularity="minute"), no time zone.`
		);
		return undefined;
	}
}

/**
 * Whether the field speaks text: once a value (or an end) was a string, it stays so. `granularity` decides the
 * shape written back. Call while the component initialises.
 */
export function dateText(
	values: () => readonly (DateInput | undefined)[],
	granularity: () => string = () => "day"
) {
	let text = untrack(() => values().some((v) => typeof v === "string"));
	$effect.pre(() => {
		if (values().some((v) => typeof v === "string")) text = true;
	});
	return {
		/** A picked or typed date, in the form the app uses. */
		out(date: DateValue | undefined): DateInput | undefined {
			if (!text) return date;
			if (!date) return "";
			return granularity() === "day" ? toCalendarDate(date).toString() : date.toString();
		},
	};
}
