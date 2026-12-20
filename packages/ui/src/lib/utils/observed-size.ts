/**
 * The block size of an element as laid out, from its `ResizeObserver` entry. The observer reports the box before CSS
 * transforms, so a popover that scales in or a row that slides does not change it; `getBoundingClientRect()` returns
 * the transformed box and would store a scaled height (#1931). Use this wherever a measured size feeds layout math.
 */
export function observedBlockSize(entry: ResizeObserverEntry): number {
	const border = entry.borderBoxSize?.[0]?.blockSize;
	if (border !== undefined) return border;
	// No `borderBoxSize` (older WebKit): the laid-out border box, which a transform does not change either.
	return entry.target instanceof HTMLElement ? entry.target.offsetHeight : entry.contentRect.height;
}
