// ─── What closes what in one inline Markdown text ────────────────────────────────────────────────────
// A text can be nothing but openers. Every position is answered once here, so an opener that never closes
// does not walk to the end of the text again.

const WS = /\s/;
const ALNUM = /[\p{L}\p{N}]/u;

/** The code span that opens at `at`: how many backticks, and where the same number closes it (-1 for never). */
export function codeSpan(src: string, at: number): { n: number; end: number } {
	let n = 1;
	while (src[at + n] === "`") n++;
	return { n, end: src.indexOf("`".repeat(n), at + n) };
}

/** For each `[` and `(` of `src`, the index of what closes it; 0 for none. A `(` closes on its own line. */
export function bracketPairs(src: string): Int32Array {
	const pairs = new Int32Array(src.length);
	const square: number[] = [];
	const round: number[] = [];
	for (let j = 0; j < src.length; j++) {
		const c = src[j];
		if (c === "\\") j++;
		else if (c === "[") square.push(j);
		else if (c === "(") round.push(j);
		else if (c === "\n") round.length = 0;
		else if (c === "]" || c === ")") {
			const open = (c === "]" ? square : round).pop();
			if (open !== undefined) pairs[open] = j;
		}
	}
	return pairs;
}

/** `(from, ch, len)`: the index that closes an emphasis run opened just before `from`, or -1. */
export type FindCloser = (from: number, ch: string, len: number) => number;

export function emphasisClosers(src: string): FindCloser {
	/** By marker, then by position: the closer from there on, plus 2; 0 is "not asked yet". */
	const known = new Map<string, Int32Array>();

	/** The position after the token at `j`: an escape and a code span are stepped over whole. */
	const after = (j: number): number => {
		if (src[j] === "\\") return j + 2;
		if (src[j] !== "`") return j + 1;
		const { n, end } = codeSpan(src, j);
		return end > 0 ? end + n : j + n;
	};

	return (from, ch, len) => {
		const marker = ch.repeat(len);
		const closes = (j: number) => {
			if (!src.startsWith(marker, j) || WS.test(src[j - 1])) return false;
			const next = src[j + len];
			if (len === 1 && (next === ch || src[j - 1] === ch)) return false;
			return !(ch === "_" && next !== undefined && ALNUM.test(next));
		};
		let answers = known.get(marker);
		if (!answers) {
			answers = new Int32Array(src.length);
			known.set(marker, answers);
		}
		const start = after(from);
		let stop = start;
		while (stop < src.length && !answers[stop] && !closes(stop)) stop = after(stop);
		let closer = -1;
		if (stop < src.length) closer = answers[stop] ? answers[stop] - 2 : stop;
		for (let j = start; j < stop; j = after(j)) answers[j] = closer + 2;
		return closer;
	};
}
