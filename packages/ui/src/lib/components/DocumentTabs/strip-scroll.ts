// The scrolling area of `DocumentTabs`: a vertical wheel scrolls it sideways (a mouse has no
// horizontal wheel), and, when asked, it reports whether the tabs overflow it.

export function stripScroll(
	el: HTMLElement,
	onoverflow?: (overflowing: boolean) => void
): () => void {
	const wheel = (e: WheelEvent) => {
		const sideways = Math.abs(e.deltaX) >= Math.abs(e.deltaY);
		if (e.ctrlKey || sideways || el.scrollWidth <= el.clientWidth) return;
		e.preventDefault();
		el.scrollLeft += e.deltaY;
	};
	el.addEventListener("wheel", wheel, { passive: false });
	// The list grows with its tabs and the area with the window: either can start or end an overflow.
	const ro = onoverflow
		? new ResizeObserver(() => onoverflow(el.scrollWidth > el.clientWidth))
		: null;
	for (const node of [el, el.firstElementChild]) if (node) ro?.observe(node);
	return () => {
		el.removeEventListener("wheel", wheel);
		ro?.disconnect();
	};
}
