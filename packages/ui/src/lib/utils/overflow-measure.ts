/** Which items of a row do not fit: the measurement behind `overflow.ts`. */

export interface OverflowOptions {
	/** Items that may move, in order. */
	items: readonly HTMLElement[];
	/** The row they sit in. Its `clientWidth` is the room available. */
	container: HTMLElement;
	/** Width the "More" trigger takes, reserved while at least one item has moved. */
	reserve: number;
	/** Gap between items in px. */
	gap: number;
	/** An item that never moves (a primary action). It still takes room. */
	pinned?: (el: HTMLElement) => boolean;
	/** Most unpinned items that stay, however much room there is. */
	max?: number;
	/** The "More" trigger is shown even when nothing moves: its width and one gap are taken off the room before anything fits. */
	reserveAlways?: boolean;
}

/**
 * Indexes of the items that do not fit, measured on the items' natural widths (`items` must be laid
 * out, not hidden). Pinned items are kept first; the rest keep their order and the first one that
 * does not fit moves with everything after it, so the menu order matches the row order.
 */
export function measureOverflow({
	items,
	container,
	reserve,
	gap,
	pinned,
	reserveAlways,
	max = Number.POSITIVE_INFINITY,
}: OverflowOptions): Set<number> {
	const widths = items.map((el) => el.getBoundingClientRect().width);
	const room = container.clientWidth;
	const total = (idx: number[]) =>
		idx.reduce((sum, i) => sum + widths[i], 0) + gap * Math.max(0, idx.length - 1);
	const all = items.map((_, i) => i);
	const loose = all.filter((i) => !pinned?.(items[i])).length;
	if (loose <= max && total(all) + (reserveAlways ? reserve + gap : 0) <= room + 0.5)
		return new Set();

	const keep = all.filter((i) => pinned?.(items[i]));
	const budget = room - reserve - gap;
	const moved = new Set<number>();
	let fits = true;
	let stay = 0;
	for (const i of all) {
		if (pinned?.(items[i])) continue;
		if (fits && stay < max && total([...keep, i]) <= budget) {
			keep.push(i);
			stay++;
		} else {
			fits = false;
			moved.add(i);
		}
	}
	return moved;
}
