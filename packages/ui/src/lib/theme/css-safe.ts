// What a theme writes into an inline `<style>`: its values may be an app's data (a theme per customer).
import { cssBlock as rawBlock } from "../utils/palette-generator.js";

/** A preset id is written into a selector inside an inline `<style>`: nothing that closes either. */
// oxlint-disable-next-line no-control-regex -- control characters are what it refuses
const PRESET_ID = /^[^"'\\<>{};\x00-\x1f\x7f]+$/;
const PROPERTY = /^[\p{L}\p{N}_-]+$/u;

/**
 * What an unquoted `url(...)` may hold. A browser reads `url(` as one token up to its `)` and `#url(` or `aurl(` as a
 * bracket with strings inside; with none of these characters both readings end at the same `)`.
 */
const BARE_URL = /^(?!.*\/\*)[^"'()[\]{}\\]*$/s;
const QUOTED = /^[ \t\n\r\f]*["']/;

/**
 * True when `value` stays one declaration value: strings, comments, brackets and `url(` closed, no `;` or `{`
 * outside them, no escape outside a string.
 */
function oneValue(value: string): boolean {
	const open: string[] = [];
	let quote = "";
	for (let i = 0; i < value.length; i++) {
		const c = value[i] as string;
		if (quote) {
			if (c === "\\") i++;
			else if (c === quote) quote = "";
			else if (c === "\n" || c === "\r" || c === "\f") return false;
		} else if (c === '"' || c === "'") quote = c;
		else if (c === "\\" || value.startsWith("<!--", i)) return false;
		else if (c === "/" && value[i + 1] === "*") {
			i = value.indexOf("*/", i + 2) + 1;
			if (!i) return false;
		} else if (
			c === "(" &&
			/url$/i.test(value.slice(i - 3, i)) &&
			!QUOTED.test(value.slice(i + 1))
		) {
			const end = value.indexOf(")", i);
			if (end < 0 || !BARE_URL.test(value.slice(i + 1, end))) return false;
			i = end;
		} else if (c === "(") open.push(")");
		else if (c === "[") open.push("]");
		else if (c === "{") {
			if (!open.length) return false;
			open.push("}");
		} else if (c === ")" || c === "]" || c === "}") {
			if (open.pop() !== c) return false;
		} else if (c === ";" && !open.length) return false;
	}
	return !quote && !open.length;
}

/** `cssBlock` for values that may be an app's data (a theme per customer): each stays in its declaration. */
export function cssBlock(
	selector: string,
	vars: Record<string, string>,
	docs?: Record<string, string>
): string {
	const safe: Record<string, string> = {};
	for (const [name, raw] of Object.entries(vars)) {
		// `</style` would close the element the CSS ships in; to CSS `<\/` is the same `/`.
		const value = String(raw)
			.replace(/[;\s]+$/, "")
			.replace(/<\/(?=style)/gi, "<\\/");
		if (!PROPERTY.test(name) || !oneValue(value))
			throw new Error(
				`[codeatlasdev/ui] theme: ${JSON.stringify(name)}: ${JSON.stringify(value)} is not one CSS declaration (no ";", "{", "}" or unclosed quote; quote the address of a url(); one token or property per entry)`
			);
		safe[name] = value;
	}
	return rawBlock(selector, safe, docs);
}

/** Throws on a preset whose id or color cannot be written into the theme. */
export function assertPreset({ id, color }: { id: string; color: string }): void {
	if (typeof id !== "string" || !PRESET_ID.test(id))
		throw new Error(
			`[codeatlasdev/ui] preset id ${JSON.stringify(id)}: no quotes, backslash, "<", ">", "{", "}", ";" or control characters`
		);
	if (!/^#[0-9a-f]{6}$/i.test(color))
		throw new Error(`[codeatlasdev/ui] preset "${id}": color must be #rrggbb`);
}
