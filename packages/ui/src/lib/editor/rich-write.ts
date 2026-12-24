// ─── Model → source, in either dialect (see `rich.ts`) ─────────────────────────────────────────────
import type { Marks, RichDialect, RichSeg } from "./rich.js";

const escapeText = (s: string) => s.replace(/[\\*_`[~]/g, "\\$&");

/** Inline code: a fence longer than any backtick run inside, padded when the code starts or ends with one. */
function fenced(inner: string): string {
	const longest = [...inner.matchAll(/`+/g)].reduce((n, m) => Math.max(n, m[0].length), 0);
	const fence = "`".repeat(longest + 1);
	return inner.startsWith("`") || inner.endsWith("`")
		? `${fence} ${inner} ${fence}`
		: `${fence}${inner}${fence}`;
}

/** Applies `mark` to `inner`, keeping the space at its edges outside (a mark cannot open or close on a space). */
function wrap(inner: string, mark: (s: string) => string): string {
	// `trim` and not a pattern: a lazy middle before `\s*$` walks every inner run of spaces again.
	const core = inner.trim();
	if (!core) return inner;
	const lead = inner.length - inner.trimStart().length;
	return inner.slice(0, lead) + mark(core) + inner.slice(lead + core.length);
}

const around = (fence: string) => (s: string) => `${fence}${s}${fence}`;

const DIALECTS = {
	markdown: {
		bold: around("**"),
		italic: around("*"),
		strike: around("~~"),
		code: fenced,
		text: escapeText,
	},
	// A chat app has no escape character: the text is what gets sent.
	chat: {
		bold: around("*"),
		italic: around("_"),
		strike: around("~"),
		code: around("```"),
		text: (s: string) => s,
	},
};
type Syntax = (typeof DIALECTS)[RichDialect];
type Mark = Exclude<keyof Marks, "code">;

/** Code is the innermost mark; its text is literal. */
function leaf(segs: RichSeg[], syntax: Syntax): string {
	let out = "";
	for (let i = 0; i < segs.length;) {
		let j = i;
		while (j < segs.length && !!segs[j].code === !!segs[i].code) j++;
		const text = segs
			.slice(i, j)
			.map((s) => (s.t === "var" ? `{{${s.key}}}` : s.code ? s.v : syntax.text(s.v)))
			.join("");
		out += segs[i].code ? wrap(text, syntax.code) : text;
		i = j;
	}
	return out;
}

/**
 * Wraps the runs of `keys` around the text. `fixed`: an earlier key is always outside a later one (bold
 * outside italic). Otherwise the longest run is outside, so a mark that holds others is written once.
 */
function nest(segs: RichSeg[], keys: Mark[], fixed: boolean, syntax: Syntax): string {
	let out = "";
	for (let i = 0; i < segs.length;) {
		let key: Mark | undefined;
		let end = i + 1;
		for (const [n, k] of keys.entries()) {
			if (!segs[i][k]) continue;
			let j = i + 1;
			while (j < segs.length && segs[j][k] && !(fixed && keys.slice(0, n).some((h) => segs[j][h])))
				j++;
			if (!key || j > end) {
				key = k;
				end = j;
			}
			if (fixed) break;
		}
		if (key) {
			const rest = keys.filter((k) => k !== key);
			out += wrap(nest(segs.slice(i, end), rest, fixed, syntax), syntax[key]);
		} else {
			while (end < segs.length && !keys.some((k) => segs[end][k])) end++;
			out += leaf(segs.slice(i, end), syntax);
		}
		i = end;
	}
	return out;
}

export function writeLine(segs: RichSeg[], dialect: RichDialect): string {
	// Markdown without a strikethrough keeps the order it has always been saved in: bold outside italic.
	const fixed = dialect === "markdown" && !segs.some((s) => s.strike);
	return nest(segs, ["bold", "italic", "strike"], fixed, DIALECTS[dialect]);
}
