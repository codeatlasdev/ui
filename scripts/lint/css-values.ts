/**
 * The values `codeatlas-ui lint` does not read, which the library still writes as a token or a named variable
 * (docs/component-css.md): type, motion, z-index, opacity and lengths in font or screen units. A literal inside
 * `var(--ca-x, …)` is that variable's default, and `@keyframes` bodies are the drawing itself.
 */
export type ValueKind = "type" | "motion" | "z-index" | "opacity" | "size";

export interface WrittenValue {
	kind: ValueKind;
	line: number;
	decl: string;
}

const nonZero = (value: string, re: RegExp) =>
	[...value.matchAll(re)].some((m) => Number(m[1]) !== 0);
const TIME = /(?<![\w.-])-?(\d*\.?\d+)m?s\b/g;
// Plain `ease` is what CSS does when nothing is said.
const EASING = /cubic-bezier\(|(?<![\w-])ease-(?:in|out|in-out)/;
/** Font and screen units. `em` and `lh` follow the text around them, so they stay the drawing's own. */
const LENGTH = /(?<![\w.-])-?(\d*\.?\d+)(?:rem|ch|ex|vw|vh|dvh|svh|lvh|vmin|vmax|cqi|cqw)\b/g;
const WHOLE_SCREEN = /(?<![\w.-])100(?:vw|vh|dvh|svh|lvh|vmax|cqi|cqw)\b/g;
const UNIT_TIMES = /var\(--ca-space-unit\)\s*\*\s*-?\d/;

/** `value` without its `var()` calls, fallbacks included. */
function bare(value: string): string {
	let out = "";
	for (let i = 0; i < value.length; i++) {
		if (!value.startsWith("var(", i)) {
			out += value[i];
			continue;
		}
		let depth = 0;
		for (i += 3; i < value.length; i++) {
			if (value[i] === "(") depth++;
			else if (value[i] === ")" && --depth === 0) break;
		}
		out += "V";
	}
	return out;
}

function kindOf(prop: string, raw: string): ValueKind | undefined {
	// `var(--ca-space-unit) * 70` is a size written in units, unless it already is a variable's default.
	if (UNIT_TIMES.test(raw) && !/var\(--ca-[\w-]+,\s*calc\(var\(--ca-space-unit\)/.test(raw))
		return "size";
	const value = bare(raw);
	if (prop === "font-weight" && /\b(?:[1-9]00|bold|bolder|lighter)\b/.test(value)) return "type";
	// A sum over tokens (`calc(var(--ca-space-5) - 2 * …)`) is derived; a number or a length of its own is not.
	if (prop === "line-height" && /^(?![01]$)\d*\.?\d+(?:rem|em|px|%)?(?: !important)?$/.test(value))
		return "type";
	// `1em` is the size of the text around: no value of its own.
	if (
		(prop === "font-size" || prop === "letter-spacing") &&
		nonZero(value.replace(/(?<![\d.])1em\b/g, ""), /(?<![\w.])-?(\d*\.?\d+)(?:px|rem|em|%)/g)
	)
		return "type";
	if (prop === "font" && /(?<![\w.-])(?!1\b)\d/.test(value)) return "type";
	if (/^(?:transition|animation)/.test(prop)) {
		if (EASING.test(value)) return "motion";
		if (nonZero(value.replace(/\b0\.001ms\b/g, ""), TIME)) return "motion";
	}
	if (prop === "z-index" && /^-?\d{2,}$/.test(value)) return "z-index";
	if (prop === "opacity" && !/^(?:0|1|0%|100%)$/.test(value) && /(?<![\w-])\.?\d/.test(value))
		return "opacity";
	// The tiles of a painted background are the drawing itself.
	if (prop.startsWith("background")) return undefined;
	if (nonZero(value.replace(WHOLE_SCREEN, ""), LENGTH)) return "size";
	if (prop.includes("radius") && /(?<![\w.])(?!50%|100%)[\d.]*[1-9][\d.]*(?:%|em\b)/.test(value))
		return "size";
	return undefined;
}

const blank = (s: string) => s.replace(/[^\n]/g, " ");

/** Comments, at-rule conditions and `@keyframes` bodies blanked, offsets kept. */
function prose(css: string): string {
	let out = css
		.replace(/\/\*[\s\S]*?\*\//g, blank)
		.replace(/@(?:media|container|supports|import|layer)[^{;]*/g, blank);
	for (const m of out.matchAll(/@keyframes[^{]*\{/g)) {
		let depth = 1;
		let i = m.index + m[0].length;
		for (; i < out.length && depth; i++) depth += out[i] === "{" ? 1 : out[i] === "}" ? -1 : 0;
		out = out.slice(0, m.index) + blank(out.slice(m.index, i)) + out.slice(i);
	}
	return out;
}

/** Sheets of plain elements and utility classes: an app restyles those by selector, so they hold their own values. */
const PLAIN_SHEETS = /(?:^|\/)styles\/(?:base|prose|utilities)\.css$/;

export function writtenValues(file: string, src: string): WrittenValue[] {
	if (PLAIN_SHEETS.test(file)) return [];
	const regions = file.endsWith(".css")
		? [{ text: src, offset: 0 }]
		: [...src.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map((m) => ({
				text: m[1] ?? "",
				offset: m.index + m[0].indexOf(">") + 1,
			}));
	const out: WrittenValue[] = [];
	for (const { text, offset } of regions)
		for (const m of prose(text).matchAll(/(?<![\w-])([a-z-]+)\s*:\s*([^;{}]+)(?=[;}])/g)) {
			const [, prop = "", value = ""] = m;
			if (prop.startsWith("--")) continue;
			const kind = kindOf(prop, value.trim().replace(/\s+/g, " "));
			if (!kind) continue;
			out.push({
				kind,
				line: src.slice(0, offset + m.index).split("\n").length,
				decl: `${prop}: ${value.trim().replace(/\s+/g, " ")}`,
			});
		}
	return out;
}
