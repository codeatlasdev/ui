import type {
	CalendarDate,
	CalendarDateTime,
	DateValue,
	Time,
	ZonedDateTime,
} from "@internationalized/date";
import type { ComponentProps } from "svelte";
import type { HTMLAttributes } from "svelte/elements";
import type { FieldVariant } from "../../theme/field-tokens.js";
import type { FieldWidth } from "../../utils/field-width.js";
import type CalendarFrame from "./CalendarFrame.svelte";
import type { WeekStart } from "./date-utils.js";

/** Value of RangeCalendar / DateRangePicker. Both ends are undefined until picked. */
export interface DateRange {
	start: DateValue | undefined;
	end: DateValue | undefined;
}

/**
 * A built-in DateRangePicker preset, labelled from the i18n catalog. "Last N days" ends today;
 * `thisMonth` / `lastMonth` / `thisYear` run from the first to the last day.
 */
export type DateRangePresetId =
	| "today"
	| "yesterday"
	| "last7Days"
	| "last30Days"
	| "last90Days"
	| "thisMonth"
	| "lastMonth"
	| "thisYear";

/** A custom DateRangePicker preset: its label and its range, or a function of today that returns one. */
export interface DateRangePreset {
	label: string;
	range:
		| { start: DateValue; end: DateValue }
		| ((today: CalendarDate) => { start: DateValue; end: DateValue });
}

/** Accepted by TimeField `placeholder` / `minValue` / `maxValue`. */
export type TimeValue = Time | CalendarDateTime | ZonedDateTime;

/**
 * Props every field-shaped Date component takes (DateField, TimeField, TimePicker, MonthPicker, DatePicker,
 * DateRangePicker). Other attributes go to the field's control: the segment group (the `<input>` of a native
 * `DateField`); `class` goes to the wrapper.
 */
// single quotes and one line keep the manifest's `extends` and `size` text as it was (formatter off for the next statement)
// oxfmt-ignore
export interface DateFieldBaseProps extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'children' | 'id' | 'onchange' | 'placeholder'> {
	label?: string;
	/** Keeps `label` for assistive tech only (`.ca-sr-only`), for a field in a toolbar, table or grid that already shows its name. */
	hideLabel?: boolean;
	/** `full` (default), `auto`, `fit` or a CSS length (`--ca-field-width`). */
	width?: FieldWidth;
	description?: string;
	error?: string;
	disabled?: boolean;
	required?: boolean;
	readonly?: boolean;
	/** Default: the app's locale (`I18nProvider`, else `setLocale`); `pt-BR` while none was chosen. */
	locale?: string;
	size?: 'sm' | 'md';
	/** How the field is drawn: `outlined` (the whole outline), `filled` (a tint) or `underline` (one line). Default: the theme's (`components.field.variant`), else the surface style's own. */
	variant?: FieldVariant;
	class?: string;
}

/** A `DateFieldBaseProps` field that submits through a hidden input in native forms. */
export interface DateFieldNamedProps extends DateFieldBaseProps {
	/** Name for the hidden input (ISO string) in native forms. */
	name?: string;
}

/** Range, grid and week options Calendar, RangeCalendar, DatePicker and DateRangePicker take alike. */
export interface CalendarOptionProps {
	minValue?: DateValue;
	maxValue?: DateValue;
	/** 0 = Sunday … 6 = Saturday, or `"locale"` for the locale's own (Sunday for `en-US`, Monday for `en-GB`). @default 1 */
	weekStartsOn?: WeekStart | "locale";
	numberOfMonths?: number;
	isDateDisabled?: (date: DateValue) => boolean;
	isDateUnavailable?: (date: DateValue) => boolean;
}

/** DatePicker and DateRangePicker: a field with a calendar popover. */
export interface CalendarPickerBaseProps extends DateFieldBaseProps, CalendarOptionProps {
	/** Controls the visible month when empty. Bindable. */
	placeholder?: DateValue;
	/** Popover open state. Bindable. */
	open?: boolean;
	/** aria-label of the calendar button. */
	triggerLabel?: string;
}

/** Calendar and RangeCalendar. Other attributes go to the root `<CalendarFrame>`, which forwards them to its element. */
// single quotes and one line keep the manifest's `extends` text as it was (formatter off for the next statement)
// oxfmt-ignore
export interface CalendarBaseProps extends Omit<ComponentProps<typeof CalendarFrame>, 'value' | 'placeholder' | 'minValue' | 'maxValue' | 'disabled' | 'readonly' | 'locale' | 'weekStartsOn' | 'numberOfMonths' | 'fixedWeeks' | 'fill' | 'isDateDisabled' | 'isDateUnavailable' | 'label' | 'onchange' | 'class' | 'state' | 'range' | 'standalone' | 'children'>, CalendarOptionProps {
	disabled?: boolean;
	readonly?: boolean;
	/** Default: the app's locale (`I18nProvider`, else `setLocale`); `pt-BR` while none was chosen. */
	locale?: string;
	fixedWeeks?: boolean;
	/**
	 * Take the full width of the container instead of sizing to the content: the seven columns (and the
	 * months) share it, and a day keeps its square size, centred in its column. Adds `.ca-cal--fill`.
	 */
	fill?: boolean;
	/** Screen-reader label; the visible month/year is appended automatically. */
	label?: string;
	class?: string;
}
