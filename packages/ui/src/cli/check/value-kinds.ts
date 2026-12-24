// A literal of a kind the prop's type cannot hold (`counter={4000}`, #2426), for a type that is no closed list.
import { type Literal, valueFix } from "./values.ts";

/** The members of a union at the top level: a `|` inside `{}`, `<>`, `()` or `[]` belongs to one member. */
function members(type: string): string[] {
	const out: string[] = [];
	let depth = 0;
	let from = 0;
	for (let i = 0; i < type.length; i++) {
		const c = type[i] as string;
		if ("{<([".includes(c)) depth++;
		else if ("})]".includes(c) || (c === ">" && type[i - 1] !== "=")) depth--;
		else if (c === "|" && !depth) {
			out.push(type.slice(from, i));
			from = i + 1;
		}
	}
	out.push(type.slice(from));
	return out.map((m) => m.trim()).filter(Boolean);
}

type Kind = "string" | "number" | "boolean" | "object";

/** The kinds `type` can hold, or `null` when a member cannot be read. */
function kindsOf(
	type: string,
	aliases: ReadonlyMap<string, string>,
	seen = new Set<string>()
): Set<Kind> | null {
	const out = new Set<Kind>();
	for (const member of members(type)) {
		if (member === "undefined" || member === "null") continue;
		if (member === "string" || member === "number" || member === "boolean") out.add(member);
		else if (member === "true" || member === "false") out.add("boolean");
		else if (/^(["']).*\1$/.test(member)) out.add("string");
		else if (/^-?\d+(\.\d+)?$/.test(member)) out.add("number");
		else if (/^\{.*\}$/s.test(member)) out.add("object");
		else {
			const signature = aliases.get(member);
			if (!signature || seen.has(member)) return null;
			seen.add(member);
			const body = signature.slice(signature.indexOf("=") + 1).replace(/;\s*$/, "");
			const inner = kindsOf(body, aliases, seen);
			if (!inner) return null;
			for (const k of inner) out.add(k);
		}
	}
	return out.size ? out : null;
}

/** `a number` when the type cannot hold one, `a string` likewise; `null` when it can or cannot be told. */
export function wrongKind(type: string, aliases: ReadonlyMap<string, string>, value: Literal) {
	const kinds = kindsOf(type, aliases);
	const kind = typeof value as "string" | "number";
	return kinds && !kinds.has(kind) ? `a ${kind}` : null;
}

export function kindFix(
	prop: string,
	value: Literal,
	type: string,
	aliases: ReadonlyMap<string, string>
): string {
	const max =
		typeof value === "number" && /\{[^{}]*\bmax\??: number\b/.test(aliases.get(type) ?? type);
	return `\`${prop}\` is \`${type}\`. ${max ? `Use \`${prop}={{ max: ${value} }}\`.` : "Pass a value of that type."}`;
}

/** What is wrong with a literal the closed list `allowed` lacks, or whose kind `type` cannot hold. */
export function judgeValue(
	value: Literal,
	allowed: Literal[] | null,
	prop: { name: string; type?: string; default?: string },
	aliases: ReadonlyMap<string, string>
): { what: string | number; fix: string } | null {
	if (allowed)
		return {
			what: typeof value === "number" ? value : `'${value}'`,
			fix: valueFix(prop.name, value, allowed, prop.default),
		};
	const kind = wrongKind(prop.type!, aliases, value);
	return kind ? { what: kind, fix: kindFix(prop.name, value, prop.type!, aliases) } : null;
}
