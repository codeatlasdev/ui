// ─── The text a template editor saves ──────────────────────────────────────────────────────────────
// A small inline Markdown (`**bold**`, `*italic*`, `` `code` ``), one paragraph per line, and `{{key}}` for a
// variable. The editor (Lexical) and this model meet here: the editor builds a `RichDoc` from its state and
// reads one back, and the saved string is what `parseRich` and `serializeRich` agree on. The inline parser is
// the one `Markdown` uses (#1513), so a mark means the same thing in both. No HTML, no links: a link or a tag in
// a source is text.
import { type Inline, parseInline } from "../markdown/parse.js";
import { foldText } from "../utils/search.js";

export interface Variable {
	/** What the saved text holds: `{{key}}`. Letters, digits, `_`, `.` and `-`. */
	key: string;
	/** What the token shows. */
	label: string;
	description?: string;
}

export interface Marks {
	bold?: boolean;
	italic?: boolean;
	code?: boolean;
}
export type RichSeg = ({ t: "text"; v: string } | { t: "var"; key: string }) & Marks;
/** One array per paragraph. */
export type RichDoc = RichSeg[][];

const VAR = /\{\{\s*([\p{L}\p{N}_.-]+)\s*\}\}/gu;

function flatten(nodes: Inline[], marks: Marks, out: RichSeg[]): void {
	for (const n of nodes) {
		if (n.t === "text") out.push({ t: "text", v: n.v, ...marks });
		else if (n.t === "code") out.push({ t: "text", v: n.v, ...marks, code: true });
		else if (n.t === "br") out.push({ t: "text", v: " ", ...marks });
		else if (n.t === "strong") flatten(n.c, { ...marks, bold: true }, out);
		else if (n.t === "em") flatten(n.c, { ...marks, italic: true }, out);
		else flatten(n.c, marks, out);
	}
}

const same = (a: Marks, b: Marks) =>
	!!a.bold === !!b.bold && !!a.italic === !!b.italic && !!a.code === !!b.code;
const marksOf = (s: Marks): Marks => ({
	...(s.bold && { bold: true }),
	...(s.italic && { italic: true }),
	...(s.code && { code: true }),
});

/** Splits text segments at the variables the app allows; others stay text. */
function split(segs: RichSeg[], allowed: ReadonlySet<string>): RichSeg[] {
	const out: RichSeg[] = [];
	const push = (s: RichSeg) => {
		const last = out[out.length - 1];
		if (s.t === "text" && last?.t === "text" && same(last, s)) last.v += s.v;
		else out.push(s);
	};
	for (const s of segs) {
		if (s.t !== "text") {
			push(s);
			continue;
		}
		let at = 0;
		for (const m of s.v.matchAll(VAR)) {
			if (!allowed.has(m[1])) continue;
			if (m.index > at) push({ ...s, v: s.v.slice(at, m.index) });
			push({ t: "var", key: m[1], ...marksOf(s) });
			at = m.index + m[0].length;
		}
		if (at < s.v.length) push({ ...s, v: s.v.slice(at) });
	}
	return out;
}

/** Source → model. A `{{key}}` whose key is not in `variables` stays text. */
export function parseRich(source: string, variables: readonly Variable[]): RichDoc {
	const allowed = new Set(variables.map((v) => v.key));
	return source.split("\n").map((line) => {
		const segs: RichSeg[] = [];
		flatten(parseInline(line), {}, segs);
		return split(segs, allowed);
	});
}

const escapeText = (s: string) => s.replace(/[\\*_`[~]/g, "\\$&");

/** Inline code: a fence longer than any backtick run inside, padded when the code starts or ends with one. */
function code(inner: string): string {
	const longest = Math.max(0, ...[...inner.matchAll(/`+/g)].map((m) => m[0].length));
	const fence = "`".repeat(longest + 1);
	return inner.startsWith("`") || inner.endsWith("`")
		? `${fence} ${inner} ${fence}`
		: `${fence}${inner}${fence}`;
}

/** Applies `mark` to `inner`, keeping the space at its edges outside (a mark cannot open or close on a space). */
function wrap(inner: string, mark: (s: string) => string): string {
	const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(inner) as RegExpExecArray;
	return m[2] ? `${m[1]}${mark(m[2])}${m[3]}` : inner;
}

function render(segs: RichSeg[], level: 0 | 1 | 2): string {
	if (level === 2) {
		// Code is the innermost mark; its text is literal.
		let out = "";
		for (let i = 0; i < segs.length; ) {
			let j = i;
			while (j < segs.length && !!segs[j].code === !!segs[i].code) j++;
			const run = segs.slice(i, j);
			const text = run
				.map((s) => (s.t === "var" ? `{{${s.key}}}` : s.code ? s.v : escapeText(s.v)))
				.join("");
			out += segs[i].code ? wrap(text, code) : text;
			i = j;
		}
		return out;
	}
	const key = level === 0 ? "bold" : "italic";
	let out = "";
	for (let i = 0; i < segs.length; ) {
		let j = i;
		while (j < segs.length && !!segs[j][key] === !!segs[i][key]) j++;
		const inner = render(segs.slice(i, j), (level + 1) as 1 | 2);
		out += segs[i][key] ? wrap(inner, (x) => (level === 0 ? `**${x}**` : `*${x}*`)) : inner;
		i = j;
	}
	return out;
}

/** Model → source. Adjacent text with the same marks is one run. */
export function serializeRich(doc: RichDoc): string {
	return doc.map((p) => render(p, 0)).join("\n");
}

/** The variables the list offers for what was typed after `{{`: label or key, accents and case ignored, label hits first. */
export function matchVariables(variables: readonly Variable[], query: string): Variable[] {
	const q = foldText(query.trim());
	if (!q) return [...variables];
	const label = variables.filter((v) => foldText(v.label).includes(q));
	const key = variables.filter((v) => !label.includes(v) && foldText(v.key).includes(q));
	return [...label, ...key];
}

/** The keys of the variables in a saved text, in order. */
export function variablesIn(source: string): string[] {
	return [...source.matchAll(VAR)].map((m) => m[1]);
}

/** A saved text with each variable replaced by its value; one without a value stays as written. */
export function renderRich(source: string, values: Readonly<Record<string, string>>): string {
	return source.replace(VAR, (whole, key: string) => (key in values ? values[key] : whole));
}
