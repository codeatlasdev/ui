import { goto } from "$app/navigation";
// $app/state works on Kit >=2.12 and Kit 3 ($app/stores was removed in Kit 3).
import { page } from "$app/state";
import { dismissTopLayer } from "../primitives/layer.js";
import { decideBack, type Routes } from "../utils/routes.js";
import { gotoOptions } from "./goto-options.js";
import { navigationDepth } from "./navigation-depth.js";

/**
 * The Back of an installed-app header, decided in one place: an open overlay closes first (the URL does
 * not change), else the app's own history steps back, else a deep link goes to the route's declared
 * `parent`, else nothing. `shows` is false on a tab root and on a route with no parent.
 *
 *   const nav = useAppBack(routes);
 *   <AppShellLayout {routes} onBack={nav.back} … />
 *
 * Mount `<OverlayHistory />` once so the overlay and the in-app depth are tracked.
 */
export function useAppBack(routes: Routes) {
	return {
		/** Whether the current route wants a Back button. */
		get shows(): boolean {
			return routes.showsBack(page.url.pathname);
		},
		/** Runs the decision. Returns what it did, for the caller that wants to react. */
		back() {
			const action = decideBack({
				overlay: dismissTopLayer(),
				depth: navigationDepth(),
				parent: routes.parent(page.url.pathname),
			});
			if (action.kind === "history") history.back();
			else if (action.kind === "parent") void goto(action.to, gotoOptions({ replace: true }));
			return action;
		},
	};
}
