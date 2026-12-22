import {
	formatCurrency,
	formatDate,
	formatNumber,
	formatPercent,
	formatRelativeTime,
} from "../utils/format.js";
import { useLocale } from "./state.svelte.js";

/** What `useFormat` returns: each call reads the active locale, so a value follows a language switch. */
export interface LocaleFormat {
	/** `1.234,5` in pt-BR, `1,234.5` in en. */
	number(value: number, options?: Intl.NumberFormatOptions): string;
	/** An amount in units of the currency (`1240`), with its ISO 4217 code (`"BRL"`). */
	currency(
		value: number,
		code: string,
		options?: Omit<Intl.NumberFormatOptions, "style" | "currency">
	): string;
	/** A `YYYY-MM-DD` string is that day in every time zone. */
	date(value: Date | number | string, options?: Intl.DateTimeFormatOptions): string;
	/** "3 days ago", "in 1 hour". */
	relative(value: Date | number | string): string;
	/** A ratio: `0.125` is `12,5%` in pt-BR. */
	percent(ratio: number, options?: { maximumFractionDigits?: number }): string;
}

/**
 * Dates, numbers and money in the app's language: the locale of the nearest `I18nProvider`, else of `setLocale`. Call it
 * at the top level of a component's `<script>`. The plain `formatDate` and `formatCurrency` write English unless told.
 *
 * @example
 * const format = useFormat();
 * // {format.date(order.date)} {format.currency(order.total, "BRL")}
 */
export function useFormat(): LocaleFormat {
	const locale = useLocale();
	return {
		number: (value, options) => formatNumber(value, locale(), options),
		currency: (value, code, options) => formatCurrency(value, code, locale(), options),
		date: (value, options) => formatDate(value, locale(), options),
		relative: (value) => formatRelativeTime(value, locale()),
		percent: (ratio, options) => formatPercent(ratio, { ...options, locale: locale() }),
	};
}
