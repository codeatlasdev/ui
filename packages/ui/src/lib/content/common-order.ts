/** Above this many cells the table of the longest common subsequence is not built. */
const TABLE_CELLS = 4_000_000;

/** The index pairs of a longest common subsequence of `a` and `b`, in order. */
export function commonOrder(a: readonly string[], b: readonly string[]): [number, number][] {
	return a.length * b.length > TABLE_CELLS ? byPosition(a, b) : byTable(a, b);
}

function byTable(a: readonly string[], b: readonly string[]): [number, number][] {
	const n = a.length;
	const m = b.length;
	const lcs = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
	for (let i = n - 1; i >= 0; i--)
		for (let j = m - 1; j >= 0; j--)
			lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
	const out: [number, number][] = [];
	for (let i = 0, j = 0; i < n && j < m;) {
		if (a[i] === b[j]) out.push([i++, j++]);
		else if (lcs[i + 1][j] >= lcs[i][j + 1]) i++;
		else j++;
	}
	return out;
}

/**
 * The same answer for ids that do not repeat, without the table: the longest run of `b` whose positions in
 * `a` only grow. A repeated id is matched once, which still gives a correct (if longer) diff.
 */
function byPosition(a: readonly string[], b: readonly string[]): [number, number][] {
	const at = new Map(a.map((id, i) => [id, i]));
	/** For each length, the pair with the smallest position in `a` that ends a run of it. */
	const ends: { i: number; j: number; prev: number }[] = [];
	const last: number[] = [];
	b.forEach((id, j) => {
		const i = at.get(id);
		if (i === undefined) return;
		let low = 0;
		let high = last.length;
		while (low < high) {
			const mid = (low + high) >> 1;
			if (ends[last[mid]].i < i) low = mid + 1;
			else high = mid;
		}
		last[low] = ends.push({ i, j, prev: low ? last[low - 1] : -1 }) - 1;
	});
	const out: [number, number][] = [];
	for (let k = last.at(-1) ?? -1; k >= 0; k = ends[k].prev) out.push([ends[k].i, ends[k].j]);
	return out.reverse();
}
