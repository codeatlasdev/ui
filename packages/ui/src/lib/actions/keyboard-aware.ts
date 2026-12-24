import { attachable } from "./attachable.js";
import { padForKeyboard } from "./pad-for-keyboard.svelte.js";

/**
 * Keeps an element (composer, form, full-screen pane) above the on-screen keyboard: while it is open, adds
 * `--ca-kb-inset` to the element's own bottom padding, and scrolls the focused field inside it back into view. Inside
 * another element that does it, it adds nothing. On iOS a field that takes focus does not move the page.
 * Starts the viewport store if nobody did.
 * @example `<form {@attach keyboardAware()}>…</form>`
 */
export const keyboardAware = /* @__PURE__ */ attachable<HTMLElement>((node) => {
	const stop = padForKeyboard()(node);
	const events = new AbortController();
	// Only an iPhone or iPad knows this property, and downloads what it needs.
	if (CSS.supports("-webkit-touch-callout:none"))
		void import("./ios-keyboard.js").then((m) => m.keepPageStill(node, events.signal));
	return {
		destroy() {
			stop?.();
			events.abort();
		},
	};
});
