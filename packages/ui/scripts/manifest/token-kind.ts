/** The kind of a token, read from its value (`kind` of `tokens.json`, #2230). */
import type { TokenKind } from "../../src/cli/check/token-kinds.ts";

/** The end of the parenthesis that opens at `open`. */
function closing(s: string, open: number): number {
	for (let i = open, depth = 0; i < s.length; i++) {
		if (s[i] === "(") depth++;
		else if (s[i] === ")" && --depth === 0) return i;
	}
	return s.length;
}

/** `value` with every `var()` replaced by what it reads: the token's own value, else the fallback. */
function resolve(value: string, valueOf: (name: string) => string | undefined, depth = 0): string {
	const at = value.indexOf("var(");
	if (at < 0 || depth > 20) return value;
	const end = closing(value, at + 3);
	const [name, ...fallback] = value.slice(at + 4, end).split(",");
	const read = valueOf(name.trim()) || fallback.join(",").trim();
	return resolve(value.slice(0, at) + read + value.slice(end + 1), valueOf, depth + 1);
}

const COLOR =
	/^(?:#|(?:oklch|oklab|rgba?|hsla?|color|color-mix|light-dark)\(|(?:transparent|currentcolor|white|black)$)/i;
const LENGTH = /(?<![\w.-])-?\d*\.?\d+(?:px|r?em|ch|d?v[hw]|%)/;

/** `undefined` for a keyword (`none`, `uppercase`), a ratio, an angle or a value nobody declares. */
export function kindOf(
	value: string,
	valueOf: (name: string) => string | undefined
): TokenKind | undefined {
	const v = resolve(value, valueOf).trim();
	if (COLOR.test(v)) return "color";
	if (/^(?:url|(?:repeating-)?(?:linear|radial|conic)-gradient)\(/.test(v)) return "image";
	if (/^(?:cubic-bezier|linear|steps)\(/.test(v)) return "easing";
	if (/^(?:blur|saturate|brightness)\(/.test(v)) return "filter";
	// Sizes and colours of a shadow, or the parts of a `font`, stand side by side; one length is one length.
	const parts = v
		.replace(/\([^()]*(?:\([^()]*(?:\([^()]*\)[^()]*)*\)[^()]*)*\)/g, "()")
		.split(/\s+/);
	if (/(?:sans-serif|monospace|serif)$/.test(v))
		return parts.includes("/") ? "font" : "font-family";
	if (parts.includes("/")) return undefined;
	if (parts.length > 2 && /^(?:inset|-?\d)/.test(v)) return "shadow";
	if (/\d(?:ms|s)\b/.test(v)) return "duration";
	if (LENGTH.test(v)) return "length";
	return /^(?:calc\(\s*)?-?\d*\.?\d+(?:[\s\d.*/+()-]*)$/.test(v) ? "number" : undefined;
}
