// Where a FeedList is read from: its own scroller or, with `scroll="page"`, the page around it (the window, or the
// element an app shell scrolls). `list` is the feed or listbox element.

/** Distance from the top, in px, that still counts as "at the top". */
const NEAR_TOP = 24;

/** The element that scrolls `el` along with the page; `null` for the window. */
function pageScroller(el: Element): HTMLElement | null {
	const { body, documentElement } = el.ownerDocument;
	for (let node = el.parentElement; node && node !== body && node !== documentElement;) {
		// An `overflow-x` wrapper computes `overflow-y: auto` too: only one with something to scroll counts.
		if (
			/auto|scroll/.test(getComputedStyle(node).overflowY) &&
			node.scrollHeight > node.clientHeight
		)
			return node;
		node = node.parentElement;
	}
	return null;
}

/** How far the list's top has passed under what covers the top of the page: negative once it has. */
function pageOffset(list: HTMLElement, box: HTMLElement | null): number {
	// The list's `scroll-margin` is `--ca-sticky-top` (the app's fixed top chrome), resolved to px.
	const sticky = parseFloat(getComputedStyle(list).scrollMarginTop) || 0;
	const top = Math.max(box?.getBoundingClientRect().top ?? 0, 0) + sticky;
	return list.getBoundingClientRect().top - top;
}

/** The reader is away from the start of the list. */
export function away(list: HTMLElement, page: boolean): boolean {
	if (!page) return list.scrollTop > NEAR_TOP;
	return pageOffset(list, pageScroller(list)) < -NEAR_TOP;
}

/** Back to the start. Not `scrollIntoView`: the root's `scroll-padding` would count the sticky chrome twice. */
export function toStart(list: HTMLElement, page: boolean): void {
	if (!page) {
		list.scrollTop = 0;
		return;
	}
	const box = pageScroller(list);
	(box ?? window).scrollBy(0, pageOffset(list, box));
}

/** `onscroll` now and whenever anything around the list scrolls (a scroll does not bubble) or the window resizes. */
export function followPage(onscroll: () => void): () => void {
	const options = { capture: true, passive: true };
	document.addEventListener("scroll", onscroll, options);
	window.addEventListener("resize", onscroll, options);
	onscroll();
	return () => {
		document.removeEventListener("scroll", onscroll, options);
		window.removeEventListener("resize", onscroll, options);
	};
}

/** Calls `onend` when `sentinel` comes within `rootMargin` of what scrolls and `onaway` when it is not; returns the stop. */
export function watchEnd(
	list: HTMLElement,
	sentinel: Element,
	page: boolean,
	rootMargin: string,
	onend: () => void,
	onaway: () => void
): () => void {
	const io = new IntersectionObserver(
		(entries) => {
			if (entries.at(-1)?.isIntersecting) onend();
			else onaway();
		},
		{ root: page ? pageScroller(list) : list, rootMargin }
	);
	io.observe(sentinel);
	return () => io.disconnect();
}
