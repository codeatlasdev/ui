/**
 * A literal the prop's type does not allow (`<Button variant="primary">`), reported as `unknown-prop`. Only a type
 * that is a closed list of literals is judged: anything else (`string`, an object, a generic) may take the value.
 */
import { distance, nearest } from "./nearest.ts";

export type Literal = string | number;

/** The library's type aliases by name, to read the values a prop takes. */
export const typeAliases = (exports: readonly { name: string; signature?: string }[]) =>
	new Map(
		exports.flatMap((e) =>
			e.signature?.startsWith("type ") ? [[e.name, e.signature] as const] : []
		)
	);

/** The literals `type` allows, or `null` when it is not a closed list that can be read. */
export function allowedValues(
	type: string,
	aliases: ReadonlyMap<string, string>,
	seen = new Set<string>()
): Literal[] | null {
	const out: Literal[] = [];
	// `Responsive<X>` also takes an object per breakpoint, which is never a literal attribute.
	const members = type
		.replace(/^Responsive<(\w+)>$/, "$1")
		.split("|")
		.map((m) => m.trim())
		.filter((m) => m && m !== "undefined" && m !== "null");
	for (const member of members) {
		const text = /^(["'])(.*)\1$/.exec(member);
		if (text) out.push(text[2] as string);
		else if (/^-?\d+(\.\d+)?$/.test(member)) out.push(Number(member));
		else {
			const signature = aliases.get(member);
			if (!signature || seen.has(member)) return null;
			seen.add(member);
			const body = signature.slice(signature.indexOf("=") + 1).replace(/;\s*$/, "");
			const inner = allowedValues(body, aliases, seen);
			if (!inner) return null;
			out.push(...inner);
		}
	}
	return out.length ? out : null;
}

interface Expression {
	type?: string;
	value?: unknown;
	expressions?: unknown[];
	quasis?: { value: { cooked?: string } }[];
}
interface Part {
	type?: string;
	data?: string;
	expression?: Expression;
}

/** The value written in the markup, or `undefined` when only the running app knows it. */
export function literalOf(value: unknown): Literal | undefined {
	const [part, ...more] = (Array.isArray(value) ? value : [value]) as Part[];
	if (more.length || !part || typeof part !== "object") return undefined;
	if (part.type === "Text") return part.data;
	const e = part.expression;
	if (e?.type === "TemplateLiteral" && !e.expressions?.length) return e.quasis?.[0]?.value.cooked;
	if (e?.type !== "Literal") return undefined;
	return typeof e.value === "string" || typeof e.value === "number" ? e.value : undefined;
}

const written = (v: Literal) => (typeof v === "number" ? `{${v}}` : `'${v}'`);
const either = (list: string[]) =>
	list.length > 1 ? `${list.slice(0, -1).join(", ")} or ${list.at(-1)}` : (list[0] as string);

/** `lg` abbreviates `large`: the same first letter, and its letters in order. */
function abbreviates(short: string, word: string): boolean {
	let at = 0;
	for (const c of word) if (c === short[at]) at++;
	return short.length > 1 && short[0] === word[0] && at === short.length;
}

/** The fix: every allowed value and the one to use, by spelling, else the prop's default. */
export function valueFix(
	prop: string,
	value: Literal,
	allowed: Literal[],
	defaultText: string | undefined
): string {
	const names = allowed.map(String);
	// A typo, else the short form of the word written (`large` is `lg`).
	const [near] = [
		...nearest(String(value), new Set(names)),
		...names.filter((n) => abbreviates(n, String(value))),
	];
	const fallback = allowed.find((v) => defaultText === `'${v}'` || defaultText === String(v));
	const closest =
		near === undefined
			? (fallback ??
				[...allowed].sort(
					(a, b) => distance(String(value), String(a)) - distance(String(value), String(b))
				)[0])
			: allowed[names.indexOf(near)];
	const why = near === undefined && fallback !== undefined ? " (the default)" : "";
	return `\`${prop}\` takes ${either(allowed.map(written))}. Use ${written(closest as Literal)}${why}.`;
}
