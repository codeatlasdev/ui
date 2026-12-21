/** Pure geometry of `VirtualList`: row offsets, the row at a scroll position, where a jump to a row lands. */

/**
 * `offsets[i]` is the top of row i in scroller coordinates, starting at `start` (the header's height);
 * `offsets[n]` the total content height.
 */
export function layoutOffsets(n: number, size: (i: number) => number, start: number): number[] {
	const out = new Array<number>(n + 1);
	let y = start;
	for (let i = 0; i < n; i++) {
		out[i] = y;
		y += size(i);
	}
	out[n] = y;
	return out;
}

/** Index of the row containing `y` (last row whose top is <= y), by binary search over `offsets`. */
export function indexAt(y: number, offsets: readonly number[]): number {
	let lo = 0;
	let hi = offsets.length - 2;
	while (lo < hi) {
		const mid = (lo + hi + 1) >> 1;
		if (offsets[mid] <= y) lo = mid;
		else hi = mid - 1;
	}
	return Math.max(lo, 0);
}

/**
 * The group head whose separator is pinned at `top` (`heads`: first row of every group, ascending), and how far the
 * next group's separator (height `sepH`) pushes it up. `null` while the head's own separator is in view, before the
 * first group, or pushed out but for a sliver (a jump lands a fraction of a px short of the next group).
 */
export function pinnedGroup(
	heads: readonly number[],
	offsets: readonly number[],
	top: number,
	sepH: number
): { head: number; push: number } | null {
	if (heads.length === 0 || offsets.length < 2) return null;
	const t = indexAt(top, offsets);
	if (heads[0] > t) return null;
	let lo = 0;
	let hi = heads.length - 1;
	while (lo < hi) {
		const mid = (lo + hi + 1) >> 1;
		if (heads[mid] <= t) lo = mid;
		else hi = mid - 1;
	}
	const head = heads[lo];
	if (top <= offsets[head] + 0.5) return null;
	const next = heads[lo + 1];
	const push = next === undefined ? 0 : Math.min(0, offsets[next] - top - sepH);
	if (sepH > 0 && push < 1 - sepH) return null;
	return { head, push };
}

/** How far `VirtualList` measures while idle: viewport heights (a number), or a count of rows or pixels (#1833). */
export type MeasureAhead = number | { rows: number } | { px: number };

/** Whether `m` measures anything: every unit is off at 0. */
export const measuresAhead = (m: MeasureAhead): boolean =>
	(typeof m === "number" ? m : "rows" in m ? m.rows : m.px) > 0;

/** The first and last row `m` covers above and below the viewport `[top, top + vh)`, clamped to the list. */
export function aheadBand(
	m: MeasureAhead,
	top: number,
	vh: number,
	offsets: readonly number[]
): [number, number] {
	if (typeof m === "object" && "rows" in m)
		return [
			Math.max(0, indexAt(top, offsets) - m.rows),
			Math.min(offsets.length - 2, indexAt(top + vh, offsets) + m.rows),
		];
	const px = typeof m === "number" ? m * vh : m.px;
	return [indexAt(Math.max(0, top - px), offsets), indexAt(top + vh + px, offsets)];
}

/** Where `scrollToKey` puts the row: the top edge, the middle, the bottom edge, or the least movement that shows it. */
export type VirtualListAlign = "start" | "center" | "end" | "nearest";

/**
 * The scroll position that shows a row (top `rowTop`, height `h`) aligned in a viewport of `vh` scrolled to `top`.
 * `room` is kept above the row at `start` (a pinned separator copy covers it).
 */
export function alignTop(
	rowTop: number,
	h: number,
	vh: number,
	top: number,
	room: number,
	align: VirtualListAlign
) {
	const start = rowTop - room;
	if (align === "center") return rowTop + h / 2 - vh / 2;
	if (align === "end") return rowTop + h - vh;
	if (align === "nearest") {
		if (start < top) return start;
		if (rowTop + h > top + vh) return rowTop + h - vh;
		return top;
	}
	return start;
}
