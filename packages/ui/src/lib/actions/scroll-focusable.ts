import { attachable } from "./attachable.js";

/**
 * Makes a scroll container keyboard-reachable only while it actually overflows
 * (WCAG 2.1.1, axe `scrollable-region-focusable`): `tabindex="0"` when content is
 * wider/taller than the box, removed otherwise so non-scrolling tables add no tab stop.
 * While it is a Tab stop it carries `data-ca-scroller`, which draws its focus ring inside.
 * @example `<div class="wrap" {@attach scrollFocusable()}>…</div>`
 */
export const scrollFocusable = /* @__PURE__ */ attachable<HTMLElement>((node) => {
	let was: boolean | undefined;
	const update = () => {
		const overflows =
			node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1;
		if (overflows === was) return;
		was = overflows;
		if (overflows) {
			node.tabIndex = 0;
			node.setAttribute("data-ca-scroller", "");
		} else {
			node.removeAttribute("tabindex");
			node.removeAttribute("data-ca-scroller");
		}
	};
	const ro = new ResizeObserver(update);
	const watch = () => {
		ro.observe(node);
		for (const child of node.children) ro.observe(child);
	};
	// Content rendered after mount (hydration, async data, a lazily loaded demo) changes the
	// overflow too, at any depth: a fixed-height wrapper never resizes when what it holds grows.
	const mo = new MutationObserver(() => {
		// Observed again, it reports after this frame's layout. Measured here, a virtual list that swaps rows on a scroll
		// laid the page out once more for each one (#2870).
		ro.unobserve(node);
		watch();
	});
	mo.observe(node, { childList: true, subtree: true });
	watch();
	update();
	return {
		destroy: () => {
			ro.disconnect();
			mo.disconnect();
		},
	};
});
