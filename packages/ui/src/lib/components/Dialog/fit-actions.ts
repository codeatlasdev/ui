/**
 * Attachment for an overlay's action footer (Dialog, AlertDialog, Drawer): one line or a stack, never
 * half of each (#1350). While the actions' natural widths fit the footer they stay on one line at its
 * end; when they do not, the footer gets `data-stacked` and its CSS stacks them full width, the last
 * (primary) action on top. With `justify-content: flex-end` an overflowing row spills off the panel's
 * start edge, where nothing scrolls to it and `scrollWidth` does not even count it.
 */
export function fitActions(bar: HTMLElement): () => void {
	const measure = () => {
		const items = [...bar.children] as HTMLElement[];
		if (items.length < 2) {
			bar.removeAttribute("data-stacked");
			return;
		}
		// In a dialog that is not open yet nothing has a width, so nothing can be judged (#2732).
		if (!bar.clientWidth) return;
		const cs = getComputedStyle(bar);
		const room =
			bar.clientWidth - Number.parseFloat(cs.paddingLeft) - Number.parseFloat(cs.paddingRight);
		const gap = Number.parseFloat(cs.columnGap) || 0;
		// `max-content` is the row width the actions need, whatever layout they have now.
		let need = gap * (items.length - 1);
		for (const el of items) {
			const width = el.style.width;
			el.style.width = "max-content";
			need += el.getBoundingClientRect().width;
			el.style.width = width;
		}
		bar.toggleAttribute("data-stacked", need > room + 0.5);
	};
	// In the task that mounts the footer, and again once the dialog around it has opened: the first paint already has
	// the final layout, and the observer has nothing to change (WebKit reports a loop when it does).
	measure();
	queueMicrotask(measure);
	const ro = new ResizeObserver(measure);
	ro.observe(bar);
	const mo = new MutationObserver(measure);
	mo.observe(bar, { childList: true, subtree: true, characterData: true });
	return () => {
		ro.disconnect();
		mo.disconnect();
		bar.removeAttribute("data-stacked");
	};
}
