// ─── What closes what in one inline Markdown text ────────────────────────────────────────────────────
// A text can be nothing but openers. Every position is answered once here, so an opener that never closes
// does not walk to the end of the text again.

const WS = /\s/;
const ALNUM = /[\p{L}\p{N}]/u;

/** The code span that opens at `at`: how many backticks, and where as many of them close it (-1 for never). */
export type CodeSpans = (at: number) => { n: number; end: number };

/** Every run of backticks is found once: a text of runs that close nothing would be searched to its end for each. */
function backtickRuns(src: string) {
	const starts: number[] = [];
	const ends: number[] = [];
	/** By the end of a run, its place in the lists. An escape can open a span in the middle of a run. */
	const byEnd = new Map<number, number>();
	for (let at = src.indexOf("`"); at >= 0; at = src.indexOf("`", ends[ends.length - 1])) {
		let end = at + 1;
		while (src[end] === "`") end++;
		byEnd.set(end, starts.length);
		starts.push(at);
		ends.push(end);
	}
	const length = (run: number) => ends[run] - starts[run];
	/** For each run, the next one that is longer. */
	const longer = new Int32Array(starts.length);
	for (let run = starts.length - 1; run >= 0; run--) {
		let next = run + 1;
		while (next < starts.length && length(next) <= length(run)) next = longer[next];
		longer[run] = next;
	}
	return { starts, byEnd, length, longer };
}

export function codeSpans(src: string): CodeSpans {
	let runs: ReturnType<typeof backtickRuns> | undefined;
	return (at) => {
		runs ??= backtickRuns(src);
		const { starts, byEnd, length, longer } = runs;
		let end = at + 1;
		while (src[end] === "`") end++;
		const n = end - at;
		let run = (byEnd.get(end) ?? starts.length) + 1;
		while (run < starts.length && length(run) < n) run = longer[run];
		return { n, end: starts[run] ?? -1 };
	};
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

export function emphasisClosers(src: string, codeAt: CodeSpans): FindCloser {
	/** By marker, then by position: the closer from there on, plus 2; 0 is "not asked yet". */
	const known = new Map<string, Int32Array>();

	/** The position after the token at `j`: an escape and a code span are stepped over whole. */
	const after = (j: number): number => {
		if (src[j] === "\\") return j + 2;
		if (src[j] !== "`") return j + 1;
		const { n, end } = codeAt(j);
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
