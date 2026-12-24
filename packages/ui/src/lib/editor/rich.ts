// ─── The text a template editor saves ──────────────────────────────────────────────────────────────
// A small inline Markdown (`**bold**`, `*italic*`, `~~strike~~`, `` `code` ``), or the markup of chat apps
// (`chat-markup.ts`), one paragraph per line, and `{{key}}` for a variable. The editor (Lexical) and this model meet here: the editor builds a `RichDoc` from its state and
// reads one back, and the saved string is what `parseRich` and `serializeRich` agree on. The Markdown parser
// is the one `Markdown` uses (#1513), so a mark means the same thing in both. No HTML, no links: a link or a tag in
// a source is text.
import { parseInline } from "../markdown/inline.js";
import type { Inline } from "../markdown/tree.js";
import { foldText } from "../utils/search.js";
import { parseChat } from "./chat-markup.js";
import { writeLine } from "./rich-write.js";

/** How the saved text is written: `markdown` (default) or `chat` (`*bold*`, `_italic_`, `~strike~`). */
export type RichDialect = "markdown" | "chat";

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
	strike?: boolean;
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
		else if (n.t === "del") flatten(n.c, { ...marks, strike: true }, out);
		else flatten(n.c, marks, out);
	}
}

const same = (a: Marks, b: Marks) =>
	!!a.bold === !!b.bold &&
	!!a.italic === !!b.italic &&
	!!a.strike === !!b.strike &&
	!!a.code === !!b.code;
const marksOf = (s: Marks): Marks => ({
	...(s.bold && { bold: true }),
	...(s.italic && { italic: true }),
	...(s.strike && { strike: true }),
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
export function parseRich(
	source: string,
	variables: readonly Variable[],
	dialect: RichDialect = "markdown"
): RichDoc {
	const allowed = new Set(variables.map((v) => v.key));
	return source.split("\n").map((line) => {
		if (dialect === "chat") return split(parseChat(line), allowed);
		const segs: RichSeg[] = [];
		flatten(parseInline(line), {}, segs);
		return split(segs, allowed);
	});
}

/** Model → source. Adjacent text with the same marks is one run. */
export function serializeRich(doc: RichDoc, dialect: RichDialect = "markdown"): string {
	return doc.map((p) => writeLine(p, dialect)).join("\n");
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
