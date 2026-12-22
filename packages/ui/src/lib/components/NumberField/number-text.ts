// NumberField: the number as text, and back.

/** The decimal mark of `locale`; `.` without one. */
export const decimalOf = (locale: string | undefined): string =>
	locale
		? (new Intl.NumberFormat(locale).formatToParts(1.5).find((p) => p.type === "decimal")?.value ??
			".")
		: ".";

/** What the person typed: `null` for an empty field, `undefined` while it is not a number yet (`-`, `2,5,`). */
export function parseNumber(raw: string): number | null | undefined {
	const s = raw.replace(/[\s\u00a0\u202f]/g, "");
	if (s === "") return null;
	if (!/^[-+]?(\d+([.,]\d*)?|[.,]\d+)$/.test(s)) return undefined;
	return Number(s.replace(",", "."));
}

const places = (n: number) => (/e/i.test(String(n)) ? -1 : (String(n).split(".")[1] ?? "").length);

/** A step that keeps the precision of its operands: 0.1 + 0.2 lands on 0.3 and 1.125 + 1 on 2.125. */
export function add(n: number, delta: number): number {
	const p = Math.max(places(n), places(delta));
	return p < 0 ? n + delta : Number((n + delta).toFixed(p));
}
