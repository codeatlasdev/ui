/**
 * The one rule for a link the shell draws (#1884): a plain click on an internal link goes to the app's router
 * (`onNavigate`), so a single-page app keeps its state; anything else is the browser's.
 */
import type { Navigate } from "./types.js";

/** True for a click the app should route itself: primary button, no modifier key. */
export function isPlainClick(e: MouseEvent): boolean {
	return (
		!e.defaultPrevented && e.button === 0 && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
	);
}

/**
 * Sends a plain click on the link `e` is on to `navigate`, with the link's `href` and `via` (see `Navigate`).
 * Without `navigate` (no router: SvelteKit or a multi-page site follows the link), for a modified or middle click,
 * a `target`, a `download` or another origin, the browser follows it. True when the router took it.
 */
export function routeLink(
	e: MouseEvent,
	navigate: Navigate | undefined,
	via: "tab" | "link"
): boolean {
	const a = e.currentTarget;
	if (!navigate || !(a instanceof HTMLAnchorElement) || !isPlainClick(e)) return false;
	if ((a.target && a.target !== "_self") || a.hasAttribute("download")) return false;
	if (new URL(a.href, location.href).origin !== location.origin) return false;
	e.preventDefault();
	navigate(a.getAttribute("href") ?? a.href, via);
	return true;
}
