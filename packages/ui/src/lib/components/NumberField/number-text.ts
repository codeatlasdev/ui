// NumberField: the number as text, and back.

interface Marks {
	decimal: string;
	group: string;
	/** A whole number written in groups of this locale, leading zeros aside. */
	grouped: RegExp;
	/** Digits in the group next to the decimal mark. */
	size: number;
}

const cache = new Map<string, Marks>();
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Spaces (the group mark of `fr-FR`) and the invisible direction marks some locales write. */
const invisible = /[\s\u00a0\u202f\u061c\u200e\u200f]/g;

function marksOf(locale: string): Marks {
	let hit = cache.get(locale);
	if (!hit) {
		const parts = new Intl.NumberFormat(locale).formatToParts(1234567.5);
		const mark = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
		const whole = parts.filter((p) => p.type === "integer").map((p) => p.value.length);
		const size = whole.at(-1) ?? 3;
		const inner = whole.length > 2 ? whole.at(-2)! : size;
		const group = mark("group").replace(invisible, "");
		const g = group === "’" || group === "'" ? "['’]" : escape(group);
		hit = {
			decimal: mark("decimal") || ".",
			group,
			// No group mark left to read (a space, already removed): the digits are just digits.
			grouped: new RegExp(
				group ? `^[1-9]\\d{0,${inner - 1}}(${g}\\d{${inner}})*${g}\\d{${size}}$` : "(?!)"
			),
			size,
		};
		cache.set(locale, hit);
	}
	return hit;
}

/** The decimal mark of `locale`; `.` without one. */
export const decimalOf = (locale: string | undefined): string =>
	locale ? marksOf(locale).decimal : ".";

/** A whole part, plain or grouped, as digits; `undefined` when its groups are wrong. */
function digits(text: string, marks: Marks): string | undefined {
	if (/^\d*$/.test(text)) return text;
	// "045.000" is what typing after a "0" leaves: the zeros do not change the number.
	const bare = text.replace(/^0+(?=\d)/, "");
	return marks.grouped.test(bare) ? bare.replace(/\D/g, "") : undefined;
}

/**
 * What the person typed or pasted, read with the group and decimal marks of `locale`: `null` for an empty field,
 * `undefined` when it is not one number (`-`, `1,2,3`), never a shorter prefix of it (#2845). `.` or `,` also
 * stands for the decimal mark of a keypad from another locale, unless three digits after it read as a group.
 * `affixes` are the texts of the field's `format` to ignore (`R$`, a unit).
 */
export function parseNumber(
	raw: string,
	locale = "en-US",
	affixes: readonly string[] = []
): number | null | undefined {
	const marks = marksOf(locale);
	let s = raw;
	for (const affix of affixes) s = s.replaceAll(affix, "");
	s = s
		.replace(invisible, "")
		.replace(/−/g, "-")
		// Arabic-Indic and Persian digits.
		.replace(/[\u0660-\u0669\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) & 0xf));
	if (s === "") return null;
	const sign = /^[-+]/.test(s) ? s[0] : "";
	let body = s.slice(sign.length);
	// A mark just typed adds nothing yet: "2," is 2.
	if (body.endsWith(marks.decimal) || (marks.group && body.endsWith(marks.group)))
		body = body.slice(0, -1);
	const read = (whole: string | undefined, fraction = "") => {
		if (whole === undefined || !/^\d*$/.test(fraction) || whole + fraction === "") return undefined;
		return Number(`${sign}${whole || "0"}.${fraction}`) || 0;
	};
	const parts = body.split(marks.decimal);
	if (parts.length === 2) return read(digits(parts[0], marks), parts[1]);
	if (parts.length > 2) return undefined;
	const whole = digits(body, marks);
	if (whole !== undefined) return read(whole);
	const other = /^(\d*)([.,])(\d*)$/.exec(body);
	if (!other || other[2] === marks.decimal) return undefined;
	const [, int, mark, tail] = other;
	if (mark === marks.group && tail.length === marks.size && !/^0*$/.test(int)) return undefined;
	return read(int, tail);
}

/** The currency and unit texts of a `format`, longest first. */
export function affixesOf(formatter: Intl.NumberFormat | undefined): string[] {
	if (!formatter) return [];
	const found = [0, 1, 2]
		.flatMap((n) => formatter.formatToParts(n))
		.filter((p) => p.type === "currency" || p.type === "unit")
		.map((p) => p.value);
	return [...new Set(found)].sort((a, b) => b.length - a.length);
}

const places = (n: number) => (/e/i.test(String(n)) ? -1 : (String(n).split(".")[1] ?? "").length);

/** A step that keeps the precision of its operands: 0.1 + 0.2 lands on 0.3 and 1.125 + 1 on 2.125. */
export function add(n: number, delta: number): number {
	const p = Math.max(places(n), places(delta));
	return p < 0 ? n + delta : Number((n + delta).toFixed(p));
}
