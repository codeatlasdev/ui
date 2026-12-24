import { inPlaceOnLeave } from "../primitives/index.js";
import { watchStale } from "./overlay-history-entry.js";

/**
 * Knows when a link is taking the browser to another document. A link in a menu closes the menu too, and giving the
 * menu's entry back at that moment races the link: WebKit aborts one of the two and Back then skips the page (#2779).
 * The entry stays instead; the page steps out of it when the visitor comes back.
 *
 * `onStay` runs when the page is not left after all: the navigation was cancelled or handled in place by a router, or
 * the page came back from the back/forward cache. `idle` is `watchStale`'s.
 */
export function watchLeaving(onStay: () => void, idle: () => boolean) {
	// Left with a layer open, the page is recorded where the reader is, not at the 0 of a pinned body (#2791).
	const offPlace = inPlaceOnLeave();
	let leaving = false;
	const stay = () => {
		if (!leaving) return;
		leaving = false;
		onStay();
	};
	const onNavigate = (event: NavigateEvent) => {
		if (event.destination.sameDocument || event.downloadRequest !== null) return;
		leaving = true;
		event.signal.addEventListener("abort", stay);
	};
	const nav = window.navigation;
	nav?.addEventListener("navigate", onNavigate);
	nav?.addEventListener("currententrychange", stay);
	window.addEventListener("pageshow", stay);
	const offStale = watchStale(idle);
	return {
		/** Asked from a click handler, the answer needs one task: the link is followed after the handlers ran. */
		async soon(): Promise<boolean> {
			if (nav) await new Promise((resolve) => setTimeout(resolve));
			return leaving;
		},
		stop() {
			offPlace();
			offStale();
			nav?.removeEventListener("navigate", onNavigate);
			nav?.removeEventListener("currententrychange", stay);
			window.removeEventListener("pageshow", stay);
		},
	};
}
