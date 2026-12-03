import type { DateValue } from "@internationalized/date";
import { announce } from "../../utils/announce.js";
import type { FieldOptions } from "./field-state.svelte.js";
import type { TimeValue } from "./types.js";

/** The props a field reads the same way whatever it edits. */
export interface FieldProps {
	locale: string;
	disabled: boolean;
	readonly: boolean;
	minValue?: DateValue | TimeValue;
	maxValue?: DateValue | TimeValue;
}

/** What differs between fields: what they edit and where. Granularity defaults to `day`, the hour cycle to the locale's. */
type OwnOptions = Pick<
	FieldOptions,
	"mode" | "getValue" | "setValue" | "getPlaceholder" | "getRoot"
> &
	Partial<Pick<FieldOptions, "getGranularity" | "getHourCycle">>;

/**
 * The `FieldState` options of DateField, TimeField, DatePicker, DateRangePicker, TimePicker and MonthPicker:
 * `props` reads the shared props, `own` the rest.
 */
export function fieldOptions(props: () => FieldProps, own: OwnOptions): FieldOptions {
	return {
		getGranularity: () => "day",
		getHourCycle: () => undefined,
		...own,
		getLocale: () => props().locale,
		getDisabled: () => props().disabled,
		getReadonly: () => props().readonly,
		getMin: () => props().minValue,
		getMax: () => props().maxValue,
		announce,
	};
}
