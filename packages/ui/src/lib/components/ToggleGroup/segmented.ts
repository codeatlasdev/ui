// ─── SegmentedControl: what the track measures ───────────────────────────────
// DOM reads with no state of their own; the component decides when to call them.

const segments = (track: HTMLElement) => track.querySelectorAll<HTMLElement>(".ca-seg__item");

/**
 * Where the thumb goes under segment `index`, in layout coordinates (unaffected by the scroll position).
 * Fractional, not offsetLeft/offsetWidth: those round, and a 47.5px segment got a 48px thumb (#1013).
 */
export function thumbBox(
	track: HTMLElement,
	index: number
): { left: number; width: number } | null {
	const el = segments(track)[index];
	if (!el) return null;
	const box = el.getBoundingClientRect();
	const outer = track.getBoundingClientRect();
	// A panel still scaling in (a popover growing from its trigger) scales the rects: back to layout pixels.
	const scale = (track.offsetWidth && outer.width / track.offsetWidth) || 1;
	const left = (box.left - outer.left) / scale - track.clientLeft + track.scrollLeft;
	return { left, width: box.width / scale };
}

/** Scrolls a track wider than its box so segment `index` is inside it, without moving the page (#1051). */
export function revealSegment(track: HTMLElement, index: number): void {
	const el = segments(track)[index];
	if (!el || track.scrollWidth <= track.clientWidth) return;
	const box = el.getBoundingClientRect();
	const outer = track.getBoundingClientRect();
	const pad = Number.parseFloat(getComputedStyle(track).paddingInlineStart) || 0;
	const left = outer.left + track.clientLeft + pad;
	const right = outer.left + track.clientLeft + track.clientWidth - pad;
	if (box.left < left) track.scrollLeft -= left - box.left;
	else if (box.right > right) track.scrollLeft += box.right - right;
}

/** The values whose label is cut by an ellipsis (equal columns): those get their full text as `title`. */
export function cutValues(track: HTMLElement, values: readonly string[]): Set<string> {
	const cut = new Set<string>();
	segments(track).forEach((el, i) => {
		if (el.scrollWidth > el.clientWidth && values[i] !== undefined) cut.add(values[i]);
	});
	return cut;
}

/**
 * Calls `run` whenever one of `nodes` changes size (a container resize, a locale that lengthens labels), and
 * `settled` once web fonts have loaded. Returns the cleanup.
 */
export function onLayoutChange(
	nodes: Iterable<Element>,
	run: () => void,
	settled = run
): () => void {
	const ro = new ResizeObserver(run);
	for (const node of nodes) ro.observe(node);
	let live = true;
	void document.fonts?.ready.then(() => live && settled());
	return () => {
		live = false;
		ro.disconnect();
	};
}

/** The width the parent gives its content: what a stacked track would have as one row. */
export function roomOf(el: HTMLElement): number {
	const cs = getComputedStyle(el);
	return (
		el.clientWidth -
		(Number.parseFloat(cs.paddingLeft) || 0) -
		(Number.parseFloat(cs.paddingRight) || 0)
	);
}

/**
 * A track wider than its box: shift + wheel scrolls it sideways and a horizontal delta scrolls it; a plain vertical
 * wheel is left alone so the page keeps scrolling. Returns the cleanup.
 */
export function wheelScroll(track: HTMLElement): () => void {
	const onwheel = (e: WheelEvent) => {
		if (track.scrollWidth <= track.clientWidth) return;
		if (e.shiftKey && e.deltaX === 0 && e.deltaY !== 0) {
			e.preventDefault();
			track.scrollLeft += e.deltaY;
		} else if (e.deltaX !== 0 && !e.defaultPrevented && Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
			// Synthetic and some pointer-device events do not scroll by themselves.
			track.scrollLeft += e.deltaX;
		}
	};
	track.addEventListener("wheel", onwheel, { passive: false });
	return () => track.removeEventListener("wheel", onwheel);
}
