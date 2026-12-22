// The text of a `MoneyInput` and what it means, `null` being an empty field (#2323).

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
