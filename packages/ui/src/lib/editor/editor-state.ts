// ─── Lexical editor state ⇄ model ──────────────────────────────────────────────────────────────────
import type { Engine } from "./engine.js";
import type { Marks, RichDoc } from "./rich.js";

/** Each mark of the model and the Lexical text format that draws it. */
export const FORMATS = {
	bold: "bold",
	italic: "italic",
	strike: "strikethrough",
	code: "code",
} as const;
export type Mark = keyof typeof FORMATS;
const NAMES = Object.keys(FORMATS) as Mark[];

export function readDoc(e: Engine): RichDoc {
	const L = e.lexical;
	const lines: RichDoc = [];
	for (const block of L.$getRoot().getChildren()) {
		let line: RichDoc[number] = [];
		const kids = L.$isElementNode(block) ? block.getChildren() : [block];
		for (const n of kids) {
			if (L.$isLineBreakNode(n)) {
				lines.push(line);
				line = [];
				continue;
			}
			if (!L.$isTextNode(n)) continue;
			const marks: Marks = {};
			for (const m of NAMES) if (n.hasFormat(FORMATS[m])) marks[m] = true;
			const key = e.variableKey(n);
			line.push(key ? { t: "var", key, ...marks } : { t: "text", v: n.getTextContent(), ...marks });
		}
		lines.push(line);
	}
	return lines;
}

export function writeDoc(e: Engine, doc: RichDoc, labelOf: (key: string) => string): void {
	const L = e.lexical;
	const root = L.$getRoot();
	root.clear();
	for (const line of doc) {
		const p = L.$createParagraphNode();
		for (const s of line) {
			const node = s.t === "var" ? new e.Variable(labelOf(s.key), s.key) : L.$createTextNode(s.v);
			for (const m of NAMES) if (s[m]) node.toggleFormat(FORMATS[m]);
			p.append(node);
		}
		root.append(p);
	}
}
