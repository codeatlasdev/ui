// ─── Pure geometry behind the ready-made map layers ──────────────────────────
// No peer package and no DOM: the layers in `./index.ts` call these, and they run anywhere.

/** `[lng, lat]`. */
export type LngLat = [number, number];

/** A polygon boundary as an open ring (the first point is not repeated at the end). */
export type Ring = LngLat[];

/** One H3 cell with the mean of the values that fell into it. */
export interface HexCell {
	cell: string;
	/** Mean of the values of the points in the cell. */
	value: number;
	/** How many points fell into the cell. */
	count: number;
}

/** Groups `data` by H3 cell and averages the value of each group. Cells keep first-seen order. */
export function aggregateCells<T>(
	data: Iterable<T>,
	cell: (d: T) => string,
	value: (d: T) => number
): HexCell[] {
	const sums = new Map<string, { sum: number; count: number }>();
	for (const d of data) {
		const key = cell(d);
		const v = value(d);
		const acc = sums.get(key);
		if (acc) {
			acc.sum += v;
			acc.count++;
		} else sums.set(key, { sum: v, count: 1 });
	}
	return [...sums].map(([c, { sum, count }]) => ({ cell: c, value: sum / count, count }));
}

/** `[min, max]` of the values of `cells`, `[0, 0]` for none. */
export function valueRange(cells: readonly { value: number }[]): [number, number] {
	let min = Number.POSITIVE_INFINITY;
	let max = Number.NEGATIVE_INFINITY;
	for (const { value } of cells) {
		if (value < min) min = value;
		if (value > max) max = value;
	}
	return cells.length ? [min, max] : [0, 0];
}

/** Keeps the points `p` of `ring` where `a·p ≤ c` (Sutherland–Hodgman against one half-plane). */
function clipHalfPlane(ring: Ring, ax: number, ay: number, c: number): Ring {
	const out: Ring = [];
	for (let i = 0; i < ring.length; i++) {
		const p = ring[i] as LngLat;
		const q = ring[(i + 1) % ring.length] as LngLat;
		const fp = ax * p[0] + ay * p[1] - c;
		const fq = ax * q[0] + ay * q[1] - c;
		if (fp <= 0) out.push(p);
		if (fp <= 0 !== fq <= 0) {
			const t = fp / (fp - fq);
			out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
		}
	}
	return out;
}

/** Axis-aligned box of `points`, grown by `margin` of its size, as a ring. */
export function boundsRing(points: readonly LngLat[], margin = 0.1): Ring {
	let w = Number.POSITIVE_INFINITY;
	let s = Number.POSITIVE_INFINITY;
	let e = Number.NEGATIVE_INFINITY;
	let n = Number.NEGATIVE_INFINITY;
	for (const [x, y] of points) {
		if (x < w) w = x;
		if (x > e) e = x;
		if (y < s) s = y;
		if (y > n) n = y;
	}
	const dx = (e - w || 1) * margin;
	const dy = (n - s || 1) * margin;
	return [
		[w - dx, s - dy],
		[e + dx, s - dy],
		[e + dx, n + dy],
		[w - dx, n + dy],
	];
}

/**
 * The Voronoi cell of every site in the plane of the coordinates (lng/lat as x/y), cut to `clip`.
 * Result `i` belongs to `sites[i]`; it is empty when the cell lies wholly outside `clip` (or the
 * site repeats an earlier one). Each cell starts as `clip` and is trimmed by the bisector against
 * the other sites, nearest first, stopping once no farther site can reach it, so a cell is never
 * larger than `clip` and no vertex falls outside it. Without `clip` the box of the sites plus 10 %.
 */
export function voronoiCells(sites: readonly LngLat[], clip?: Ring): Ring[] {
	const frame = clip && clip.length >= 3 ? clip : boundsRing(sites);
	return sites.map(([sx, sy], i) => {
		const others = sites
			.map(([x, y], j) => ({ j, d2: (x - sx) ** 2 + (y - sy) ** 2 }))
			.filter(({ j }) => j !== i)
			.sort((a, b) => a.d2 - b.d2);
		let ring = frame;
		for (const { j, d2 } of others) {
			const [x, y] = sites[j] as LngLat;
			if (d2 === 0) {
				if (j < i) return [];
				continue;
			}
			let reach = 0;
			for (const [px, py] of ring) reach = Math.max(reach, (px - sx) ** 2 + (py - sy) ** 2);
			// A site farther than twice the reach of the cell has its bisector outside it.
			if (d2 > 4 * reach) break;
			ring = clipHalfPlane(ring, x - sx, y - sy, (x * x + y * y - sx * sx - sy * sy) / 2);
			if (ring.length < 3) return [];
		}
		return ring;
	});
}

/**
 * The part of `path` already travelled when `progress` (0-1) of its length is done: the points up
 * to there plus the interpolated end. Fewer than two points while nothing has moved.
 */
export function pathProgress(path: readonly LngLat[], progress: number): LngLat[] {
	const t = Math.min(1, Math.max(0, progress));
	if (t >= 1) return [...path];
	let total = 0;
	for (let i = 1; i < path.length; i++) {
		const a = path[i - 1] as LngLat;
		const b = path[i] as LngLat;
		total += Math.hypot(b[0] - a[0], b[1] - a[1]);
	}
	let left = total * t;
	const out: LngLat[] = path.length ? [path[0] as LngLat] : [];
	for (let i = 1; i < path.length && left > 0; i++) {
		const a = path[i - 1] as LngLat;
		const b = path[i] as LngLat;
		const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
		if (len > left) {
			const f = left / len;
			out.push([a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1])]);
			return out;
		}
		out.push(b);
		left -= len;
	}
	return out.length >= 2 ? out : [];
}
