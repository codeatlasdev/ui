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
