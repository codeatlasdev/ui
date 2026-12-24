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

/**
 * `(open)`: the index of the marker that closes the one at `open`, or -1. Every position is answered once, so
 * a line of openers that never close is not walked to its end for each of them.
 */
function closers(src: string): (open: number) => number {
	/** By marker, then by position: the closer from there on, plus 2; 0 is "not asked yet". */
	const known = new Map<string, Int32Array>();
	const after = (j: number) => j + (atomAt(src, j)?.[0].length ?? 1);
	return (open) => {
		const c = src[open];
		const closes = (j: number) => {
			if (src[j] !== c || SPACE.test(src[j - 1])) return false;
			const next = src[j + 1] ?? "";
			return next !== c && !WORD.test(next);
		};
		let answers = known.get(c);
		if (!answers) {
			answers = new Int32Array(src.length);
			known.set(c, answers);
		}
		// Right after the opener nothing closes: a mark holds at least one character.
		const start = after(open + 1);
		let stop = start;
		while (stop < src.length && !answers[stop] && !closes(stop)) stop = after(stop);
		let closer = -1;
		if (stop < src.length) closer = answers[stop] ? answers[stop] - 2 : stop;
		for (let j = start; j < stop; j = after(j)) answers[j] = closer + 2;
		return closer;
	};
}

export function parseChat(src: string, marks: Marks = {}, out: RichSeg[] = []): RichSeg[] {
	const closer = closers(src);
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
			const end = closer(i);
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
