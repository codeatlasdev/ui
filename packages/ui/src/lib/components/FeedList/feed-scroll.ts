import { focusables } from "../../primitives/focus.js";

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

/**
 * Where scroll anchoring is missing (Safari): remembers where the first article in view sits and returns what puts
 * it back there after items landed above it. `undefined` when the browser anchors on its own.
 */
export function keepInPlace(list: HTMLElement, page: boolean): (() => void) | undefined {
	if (globalThis.CSS?.supports?.("overflow-anchor", "auto")) return;
	const top = page ? 0 : list.getBoundingClientRect().top;
	const first = [...list.querySelectorAll(":scope > article")].find(
		(a) => a.getBoundingClientRect().bottom > top
	);
	if (!first) return;
	const was = first.getBoundingClientRect().top;
	return () => {
		const moved = first.getBoundingClientRect().top - was;
		if (moved) ((page ? pageScroller(list) : list) ?? window).scrollBy(0, moved);
	};
}

/**
 * The APG feed keys: Page Down and Page Up go to the next and previous article, Ctrl+End to what follows the feed
 * and Ctrl+Home to what precedes it. Inside a field they are the field's.
 */
export function feedKeys(e: KeyboardEvent, list: HTMLElement): void {
	const from = e.target as HTMLElement;
	if (e.defaultPrevented || e.altKey || e.shiftKey || e.metaKey) return;
	if (from.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])'))
		return;
	let to: HTMLElement | undefined;
	if (!e.ctrlKey && (e.key === "PageDown" || e.key === "PageUp")) {
		const articles = [...list.querySelectorAll<HTMLElement>(":scope > article")];
		const at = articles.findIndex((a) => a.contains(from));
		// From the feed itself: the first article in view.
		const top = list.getBoundingClientRect().top;
		const next =
			at < 0
				? articles.findIndex((a) => a.getBoundingClientRect().bottom > top)
				: at + (e.key === "PageDown" ? 1 : -1);
		to = articles[Math.min(articles.length - 1, Math.max(0, next))];
	} else if (e.ctrlKey && (e.key === "Home" || e.key === "End")) {
		const after = e.key === "End";
		const side = after ? Node.DOCUMENT_POSITION_FOLLOWING : Node.DOCUMENT_POSITION_PRECEDING;
		const outside = focusables(list.ownerDocument.body).filter(
			(el) => !list.contains(el) && !el.contains(list) && list.compareDocumentPosition(el) & side
		);
		to = after ? outside[0] : outside.at(-1);
	}
	if (!to) return;
	e.preventDefault();
	to.focus();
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
