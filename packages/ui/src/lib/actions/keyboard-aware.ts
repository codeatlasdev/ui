import { attachable } from "./attachable.js";
import { holdPage } from "./hold-field.js";
import { padForKeyboard } from "./pad-for-keyboard.svelte.js";

/** The part of the keyboard over the element: it covers what is between the element and the end of the screen first (#2879). */
function covered(node: HTMLElement): string | undefined {
	// It moves to the bottom as the page scrolls.
	for (let el: HTMLElement | null = node; el; el = el.parentElement)
		if (getComputedStyle(el).position === "sticky") return;
	// iOS gives a box from the top of what is seen, others from the top of the layout: in page pixels they agree.
	const { pageTop, offsetTop } = window.visualViewport as VisualViewport;
	const bottom = node.getBoundingClientRect().bottom + window.scrollY - pageTop + offsetTop;
	const below = Math.round(document.documentElement.clientHeight - bottom);
	if (below > 0) return `max(0px, var(--ca-kb-inset, 0px) - ${below}px)`;
}

/**
 * Keeps an element (composer, form, full-screen pane) above the on-screen keyboard: while it is open, adds the part of
 * `--ca-kb-inset` that covers the element to its own bottom padding, and scrolls the focused field inside it back into
 * view. Inside another element that does it, it adds nothing. On iOS a field that takes focus does not move the page.
 * Starts the viewport store if nobody did.
 * @example `<form {@attach keyboardAware()}>…</form>`
 */
export const keyboardAware = /* @__PURE__ */ attachable<HTMLElement>((node) => {
	const stop = padForKeyboard(covered)(node);
	const events = new AbortController();
	holdPage(node, events.signal);
	return {
		destroy() {
			stop?.();
			events.abort();
		},
	};
});
