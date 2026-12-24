// A picked result takes the reader there: the section, or else the main content, gets the focus. Without it focus
// stays on <body>, and a keyboard or screen reader starts again from the top of the page.

/** Kept in the tab, so it outlives a full page load. */
const KEY = "ca-docs-search";

const path = (url: URL | Location) => url.pathname + url.hash;

/** Sends the app to a result and focuses where it lands. */
export function goToResult(href: string, navigate: (href: string) => void) {
	try {
		sessionStorage.setItem(KEY, path(new URL(href, location.href)));
	} catch {
		// Storage can be blocked: the pick still navigates.
	}
	navigate(href);
	focusResult();
}

/** Waits for the address to be the picked one (a client-side router takes a while), then focuses. */
export function focusResult(until = performance.now() + 3000) {
	let want: string | null = null;
	try {
		want = sessionStorage.getItem(KEY);
	} catch {
		return;
	}
	if (!want) return;
	requestAnimationFrame(() => {
		if (path(location) !== want) {
			if (performance.now() < until) focusResult(until);
			return;
		}
		sessionStorage.removeItem(KEY);
		const el =
			document.getElementById(decodeURIComponent(location.hash.slice(1))) ??
			document.getElementById("main");
		if (!el) return;
		if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
		el.focus({ preventScroll: true });
	});
}
