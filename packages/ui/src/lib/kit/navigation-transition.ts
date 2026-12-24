import { type ViewTransitionOptions, viewTransition } from "../motion/view-transition.js";

/**
 * A view transition for SvelteKit's `onNavigate`, which swaps the page only after its hook resolves: returns that
 * promise, which resolves once the old page is captured, and ends the transition when the navigation completes (#2854).
 *
 *   onNavigate((nav) => navigationTransition(nav, { types: [nav.type === "popstate" ? "pop" : "push"] }))
 */
export function navigationTransition(
	nav: { complete: Promise<void> },
	options?: ViewTransitionOptions
): Promise<void> {
	return new Promise((resolve) => {
		const swap = () => {
			resolve();
			return nav.complete;
		};
		// A navigation that was cancelled or replaced rejects `complete`: the router already reports it.
		viewTransition(swap, options).catch(() => {});
	});
}
