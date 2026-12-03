import type { DateValue } from "@internationalized/date";
import { announce } from "../../utils/announce.js";
import type { CalendarStateOptions } from "./calendar-state.svelte.js";
import type { WeekStart } from "./date-utils.js";

/** The props a calendar reads the same way in Calendar, RangeCalendar, DatePicker and DateRangePicker. */
export interface CalendarProps {
	minValue?: DateValue;
	maxValue?: DateValue;
	disabled: boolean;
	readonly: boolean;
	locale: string;
	weekStartsOn: WeekStart;
	numberOfMonths: number;
	/** A popover calendar never fixes the weeks. */
	fixedWeeks?: boolean;
	isDateDisabled?: (date: DateValue) => boolean;
	isDateUnavailable?: (date: DateValue) => boolean;
}

/** What differs between calendars: single or range, what they select and where it goes. */
type OwnOptions = Pick<
	CalendarStateOptions,
	"mode" | "getPlaceholder" | "setPlaceholder" | "getLabel"
> &
	Partial<
		Pick<CalendarStateOptions, "getValue" | "getRange" | "commit" | "commitRange" | "onSelect">
	>;

const NO_RANGE = { start: undefined, end: undefined };

/**
 * The `CalendarState` options of the four calendar components: `props` reads the shared props, `own`
 * the rest. A single calendar has no range and a range calendar no single value.
 */
export function calendarOptions(props: () => CalendarProps, own: OwnOptions): CalendarStateOptions {
	return {
		getValue: () => undefined,
		getRange: () => NO_RANGE,
		...own,
		getMin: () => props().minValue,
		getMax: () => props().maxValue,
		getDisabled: () => props().disabled,
		getReadonly: () => props().readonly,
		getLocale: () => props().locale,
		getWeekStartsOn: () => props().weekStartsOn,
		getNumberOfMonths: () => props().numberOfMonths,
		getFixedWeeks: () => props().fixedWeeks ?? false,
		getIsDateDisabled: () => props().isDateDisabled,
		getIsDateUnavailable: () => props().isDateUnavailable,
		announce,
	};
}
