// ─── The markup of chat apps: `*bold*`, `_italic_`, `~strike~`, ```` ```code``` ```` ───────────────
// No escapes: whatever is not a whole mark stays as typed, so a text saves back as it was loaded. A mark
// opens and closes at a word edge, on one line, as chat apps read it.
import type { Marks, RichSeg } from "./rich.js";

const MARKS = { "*": "bold", _: "italic", "~": "strike" } as const;
const WORD = /[\p{L}\p{N}]/u;
const SPACE = /\s/;
/** Read as one piece: a code span, and a `{{variable}}` (its `_` is part of the name). */
const ATOM = /```([\s\S]+?)```|\{\{\s*[\p{L}\p{N}_.-]+\s*\}\}/uy;

function atomAt(src: string, i: number): RegExpExecArray | null {
	if (src[i] !== "`" && src[i] !== "{") return null;
	ATOM.lastIndex = i;
	return ATOM.exec(src);
}

/** Index of the marker that closes the one at `open`, or -1. */
function closer(src: string, open: number): number {
	const c = src[open];
	for (let j = open + 1; j < src.length; j++) {
		const atom = atomAt(src, j);
		if (atom) j += atom[0].length - 1;
		else if (src[j] === c && j > open + 1 && !SPACE.test(src[j - 1])) {
			const next = src[j + 1] ?? "";
			if (next !== c && !WORD.test(next)) return j;
		}
	}
	return -1;
}

export function parseChat(src: string, marks: Marks = {}, out: RichSeg[] = []): RichSeg[] {
	let text = "";
	const flush = () => {
		if (text) out.push({ t: "text", v: text, ...marks });
		text = "";
	};
	for (let i = 0; i < src.length; i++) {
		const atom = atomAt(src, i);
		if (atom) {
			if (atom[1] === undefined) text += atom[0];
			else {
				flush();
				out.push({ t: "text", v: atom[1], ...marks, code: true });
			}
			i += atom[0].length - 1;
			continue;
		}
		const c = src[i];
		const key = MARKS[c as keyof typeof MARKS];
		const before = src[i - 1] ?? "";
		if (
			key &&
			!marks[key] &&
			before !== c &&
			!WORD.test(before) &&
			!SPACE.test(src[i + 1] ?? " ")
		) {
			const end = closer(src, i);
			if (end > 0) {
				flush();
				parseChat(src.slice(i + 1, end), { ...marks, [key]: true }, out);
				i = end;
				continue;
			}
		}
		text += c;
	}
	flush();
	return out;
}
