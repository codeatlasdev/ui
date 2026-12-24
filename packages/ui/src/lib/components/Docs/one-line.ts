/**
 * Tells `set` whether the items of `nav` do not fit on one line beside the rest of `header`. The width it collapsed at is
 * kept, so it opens again only once the header is wider than that. Returns the cleanup.
 */
export function watchOneLine(
	header: HTMLElement,
	nav: HTMLElement,
	set: (compact: boolean) => void
) {
	let compact = false;
	let collapsedAt = 0;
	const change = (next: boolean) => set((compact = next));
	change(false);
	const fit = () => {
		const width = header.clientWidth;
		if (compact) {
			if (width > collapsedAt) change(false);
			return;
		}
		// Hidden by the narrow layout: nothing to measure.
		if (nav.offsetParent === null || nav.scrollWidth <= nav.clientWidth + 1) return;
		collapsedAt = width;
		change(true);
	};
	// The nav is observed too: it reappears after `compact` ends and is measured then.
	const ro = new ResizeObserver(fit);
	ro.observe(header);
	ro.observe(nav);
	return () => ro.disconnect();
}
