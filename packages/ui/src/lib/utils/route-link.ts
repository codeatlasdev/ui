/**
 * The one rule for an internal link the kit draws (#1884, #1885): a plain click goes to the app's router, so a
 * single-page app keeps its state; anything else is the browser's. The router is a component's own `onNavigate`
 * when it has one, else the one the app set with `setRouter`. SvelteKit sets none: its router already follows a
 * plain `<a>`, so a Kit app must not call `setRouter` (it would navigate twice).
 */
import type { Navigate } from "../components/AppShell/types.js";

/** What `setRouter` takes: how the app goes to an internal `href` without reloading the document. */
export interface Router {
	navigate(href: string): void;
}

let router: Router | null = null;

/**
 * The app's router for every internal link the kit draws (`Button href`, `Card href`, `Breadcrumb`, `PageShell
 * backHref`, the shell's links...), for an app without SvelteKit: a Vite SPA, Tauri, Electron, an embedded widget.
 * Call it once in the client entry, before `mount`; `null` removes it. Module state: never call it on the server.
 *
 * ```ts
 * setRouter({ navigate: (href) => router.push(href) });
 * ```
 */
export function setRouter(next: Router | null): void {
	router = next;
}

/** True for a primary click with no modifier key, whether or not a router already took it. */
export function isUnmodifiedClick(e: MouseEvent): boolean {
	return e.button === 0 && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);
}

/** True for a click the app should route itself: primary button, no modifier key, and nothing took it yet. */
export function isPlainClick(e: MouseEvent): boolean {
	return !e.defaultPrevented && isUnmodifiedClick(e);
}

/**
 * Sends a plain click on the link `e` is on to `navigate` (else the app's `setRouter`), with the link's `href` and
 * `via`. With no router (SvelteKit or a multi-page site follows the link), for a modified or middle click, a
 * `target`, a `download` or another origin, the browser follows it. True when a router took it.
 */
export function routeLink(
	e: MouseEvent,
	navigate?: Navigate,
	via: "tab" | "link" = "link"
): boolean {
	return follow(e, e.currentTarget, navigate, via);
}

/**
 * The same rule for the app's own markup (a content area full of `<a>`): one delegated listener on `root`, so no
 * link needs its own `onclick`. A kit link inside it is routed once, by its component. Returns the cleanup.
 *
 * ```ts
 * setRouter({ navigate: (href) => router.push(href) });
 * interceptLinks(); // the whole document
 * ```
 */
export function interceptLinks(root: Node = document): () => void {
	const listener = (e: Event) => {
		if (e instanceof MouseEvent && e.target instanceof Element)
			follow(e, e.target.closest("a[href]"), undefined, "link");
	};
	root.addEventListener("click", listener);
	return () => root.removeEventListener("click", listener);
}

function follow(
	e: MouseEvent,
	a: EventTarget | null,
	navigate: Navigate | undefined,
	via: "tab" | "link"
): boolean {
	if ((!navigate && !router) || !(a instanceof HTMLAnchorElement) || !isPlainClick(e)) return false;
	if ((a.target && a.target !== "_self") || a.hasAttribute("download")) return false;
	// An anchor without `href`, or with one that is no address, has no host.
	if (a.protocol + a.host !== location.protocol + location.host) return false;
	e.preventDefault();
	const href = a.getAttribute("href") as string;
	if (navigate) navigate(href, via);
	else router?.navigate(href);
	return true;
}

/** An anchor's click handler: the caller's own first (it may keep the click), then the router. */
export const routed =
	<E extends MouseEvent>(own?: ((e: E) => void) | null) =>
	(e: E): void => {
		own?.(e);
		routeLink(e);
	};
