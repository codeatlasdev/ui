// ─── Matching that ignores case and accents, with positions in the original text ────────────────────
import { foldText } from "../../utils/search.js";

/** `[start, end)` in `text` of each match of `query`, not overlapping. */
export function findRanges(text: string, query: string): [number, number][] {
	const q = foldText(query.trim());
	if (!q) return [];
	// Folding changes lengths (`é` may be one unit or two): remember where each folded unit came from.
	let folded = "";
	const from: number[] = [];
	const to: number[] = [];
	let at = 0;
	for (const char of text) {
		const part = foldText(char);
		for (let i = 0; i < part.length; i++) {
			from.push(at);
			to.push(at + char.length);
		}
		// A combining mark folds away: it belongs to the letter before it.
		if (!part && to.length) to[to.length - 1] = at + char.length;
		folded += part;
		at += char.length;
	}
	const out: [number, number][] = [];
	for (let i = folded.indexOf(q); i >= 0; i = folded.indexOf(q, i + q.length))
		out.push([from[i], to[i + q.length - 1]]);
	return out;
}
