import type { CountFormat } from "../../utils/count.js";

// A currency symbol stays glued to its number ("R$ 1.234", "1 234 €"): the space between them is a
// no-break space, so copied text, a reader's line break and a wrapping caller never split them (#1157).
export const glued = (v: string) =>
	v.replace(/(\p{Sc})[ \t]+(?=[-+\d])/gu, "$1\u00a0").replace(/(\d)[ \t]+(?=\p{Sc})/gu, "$1\u00a0");

/** The short form of a number for a narrow card: "1.2M", "R$1.2M". */
export function formatCompact(
	n: number,
	locale: string,
	format: CountFormat | undefined,
	currency: string | undefined
): string {
	const style: Intl.NumberFormatOptions =
		format === "currency"
			? { style: "currency", currency: currency ?? "BRL" }
			: format === "percent"
				? { style: "unit", unit: "percent" }
				: {};
	const digits = { minimumFractionDigits: 0, maximumFractionDigits: 1 };
	return new Intl.NumberFormat(locale, { ...style, ...digits, notation: "compact" }).format(n);
}
