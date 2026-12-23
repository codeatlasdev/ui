// The text of a `MoneyInput` and what it means, `null` being an empty field (#2323).

import { clamp } from "../utils/math.js";
import { parseAmountToCents, parseInputToCents, toFieldText, type MoneyOptions } from "./money.js";

/** An empty amount has no text; any other one is formatted. */
export const fieldText = (cents: number | null, options: MoneyOptions): string =>
	cents === null ? "" : toFieldText(cents, options);

/**
 * What `raw` means: a typed amount, or the formatted text of a fill field. `nullable` reads a text without a
 * digit as `null` instead of zero.
 */
export function readField(
	raw: string,
	entry: "fill" | "typed",
	nullable: boolean,
	options: MoneyOptions
): number | null {
	if (nullable && !/\d/.test(raw)) return null;
	return entry === "typed" ? parseAmountToCents(raw, options) : parseInputToCents(raw, options);
}

/**
 * Backspace on the zero of a fill field: the digits left are still zeros ("R$ 0,0"), so without this a phone
 * keyboard never gets the field empty again. Only one character less than the formatted zero counts.
 */
export const erasedZero = (raw: string, previous: number | null, options: MoneyOptions): boolean =>
	previous === 0 && !/[1-9]/.test(raw) && raw.length === toFieldText(0, options).length - 1;

export interface MoneyLimits {
	min?: number;
	max?: number;
	allowNegative: boolean;
}

/** An amount held to the limits; `null` (empty) stays. */
export function boundCents(cents: number | null, limits: MoneyLimits): number | null {
	if (cents === null) return null;
	const signed = limits.allowNegative ? cents : Math.abs(cents);
	return clamp(
		signed,
		limits.min ?? Number.NEGATIVE_INFINITY,
		limits.max ?? Number.POSITIVE_INFINITY
	);
}

/** What a field shows and holds after an edit; no `cents` when only the text changes. */
export interface MoneyEdit {
	text: string;
	cents?: number | null;
}

/** Type-to-fill: digits shift in from the right, and a "-" anywhere makes the amount negative. */
export function typeFill(
	raw: string,
	previous: number | null,
	nullable: boolean,
	limits: MoneyLimits,
	options: MoneyOptions
): MoneyEdit {
	const digits = raw.replace(/\D/g, "");
	const negative = limits.allowNegative && raw.includes("-");
	if (nullable && (digits === "" || erasedZero(raw, previous, options)))
		return { text: negative ? "-" : "", cents: null };
	const cents = boundCents((negative ? -1 : 1) * Number(digits || 0), limits);
	return { text: digits === "" && !negative ? "" : fieldText(cents, options), cents };
}

/** The sign button: an empty field only takes the sign of what is typed next. */
export function toggledSign(
	value: number | null,
	negativeShown: boolean,
	limits: MoneyLimits,
	options: MoneyOptions
): MoneyEdit {
	if (value === null) return { text: negativeShown ? "" : "-" };
	const cents = boundCents(-value, limits) as number;
	// Zero has no sign to show: keep a leading "-" so the digits typed next come in negative.
	return { text: toFieldText(cents === 0 && !negativeShown ? -0 : cents, options), cents };
}
