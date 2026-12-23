import type { DateValue } from "@internationalized/date";
import { fieldOptions, type FieldProps } from "./field-options.js";
import { FieldState } from "./field-state.svelte.js";
import type { DateRange } from "./types.js";

export interface RangeFieldsOptions<E> {
	shared: () => FieldProps;
	getRange: () => DateRange;
	/** Stores the range and returns what `report` sends. */
	commit: (next: DateRange) => E;
	report: (ends: E) => void;
	getPlaceholder: () => DateValue;
	getRoot: () => HTMLElement | null;
}

/** The segmented fields of `DateRangePicker`'s two ends, kept in step with the range. */
export function rangeFields<E>(o: RangeFieldsOptions<E>): [FieldState, FieldState] {
	const end = (which: "start" | "end") => {
		const field = new FieldState(
			fieldOptions(o.shared, {
				mode: "date",
				getValue: () => o.getRange()[which],
				setValue: (v) => {
					const d = v as DateValue | undefined;
					const next = { ...o.getRange(), [which]: d };
					// typing an end before the start swaps them, like picking in the calendar does
					const swap = next.start && next.end && next.end.compare(next.start) < 0;
					const ends = o.commit(swap ? { start: next.end, end: next.start } : next);
					if (!d) o.report(ends);
				},
				getPlaceholder: o.getPlaceholder,
				getRoot: o.getRoot,
			})
		);
		$effect(() => field.sync(o.getRange()[which]));
		return field;
	};
	return [end("start"), end("end")];
}
