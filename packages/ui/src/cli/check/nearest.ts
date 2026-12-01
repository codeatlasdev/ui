/**
 * Damerau-Levenshtein distance (optimal string alignment: an adjacent swap costs 1), the measure of a
 * typo: `varient` is one swap from `variant`.
 */
export function distance(a: string, b: string): number {
	const rows = a.length + 1;
	const cols = b.length + 1;
	const d: number[][] = Array.from({ length: rows }, (_, i) => [i, ...new Array<number>(cols - 1)]);
	for (let j = 1; j < cols; j++) d[0][j] = j;
	for (let i = 1; i < rows; i++)
		for (let j = 1; j < cols; j++) {
			const cost = a[i - 1] === b[j - 1] ? 0 : 1;
			d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
			if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
				d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
		}
	return d[rows - 1][cols - 1];
}

/**
 * The real names closest to `name`, nearest first: a name that differs only by case is distance 0, and
 * a candidate counts when it is within a third of the longer name (at least 1 edit). At most `limit`.
 */
export function nearest(name: string, candidates: Iterable<string>, limit = 3): string[] {
	const lower = name.toLowerCase();
	const scored: { name: string; d: number }[] = [];
	for (const c of candidates) {
		const d = distance(lower, c.toLowerCase());
		if (d <= Math.max(1, Math.floor(Math.max(name.length, c.length) / 3)))
			scored.push({ name: c, d });
	}
	return scored
		.sort((x, y) => x.d - y.d || x.name.localeCompare(y.name))
		.slice(0, limit)
		.map((s) => s.name);
}
