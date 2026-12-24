/**
 * Docs sidebar position and open groups across page loads. On a static docs site every link loads a
 * new document, so DocsShell saves the sidebar scroll before leaving, DocsNav saves its open groups,
 * and both are restored on the next page.
 *
 * `restoreSidebar` is also inlined right after the sidebar markup (see `sidebarScript`), so the
 * position is back before the first paint instead of jumping on hydration. Keep it self-contained:
 * no imports, no references outside its body.
 */
export function restoreSidebar(aside: HTMLElement, key: string): void {
	// Folds first: they change the height the saved position is measured in.
	try {
		const nav = aside.querySelector("[data-ca-folds]");
		const kept = nav && sessionStorage.getItem(nav.getAttribute("data-ca-folds") as string);
		if (kept) {
			const open: string[] = JSON.parse(kept);
			for (const fold of (nav as Element).querySelectorAll("details"))
				if (open.includes(fold.getAttribute("data-ca-group") as string)) fold.open = true;
		}
	} catch {}
	try {
		const saved = sessionStorage.getItem(key);
		// Not on a sidebar the inline script (or the reader) already moved.
		if (saved !== null && aside.scrollTop === 0) aside.scrollTop = Number(saved);
	} catch {}
	// The current page stays in view: centred in the sidebar when it is outside it. Scrolls only
	// the sidebar (never the window, unlike scrollIntoView) and never moves focus.
	const current = aside.querySelector('[aria-current="page"]');
	if (!current || !aside.clientHeight) return;
	const box = aside.getBoundingClientRect();
	const rect = current.getBoundingClientRect();
	if (rect.top < box.top || rect.bottom > box.bottom)
		aside.scrollTop += rect.top - box.top - (box.height - rect.height) / 2;
}

export function saveSidebar(aside: HTMLElement, key: string): void {
	try {
		sessionStorage.setItem(key, String(Math.round(aside.scrollTop)));
	} catch {}
}

/** The groups left open under `key`, else `fallback`: the server (Node has its own `sessionStorage`), private mode. */
export function readFolds(key: string, fallback: string[]): string[] {
	if (typeof window === "undefined") return fallback;
	try {
		const kept = sessionStorage.getItem(key);
		return kept ? JSON.parse(kept) : fallback;
	} catch {
		return fallback;
	}
}

/** Saves the groups `nav` shows open, and returns them. */
export function saveFolds(nav: Element, key: string): string[] {
	const open = [...nav.querySelectorAll("details[open]")].map(
		(fold) => fold.getAttribute("data-ca-group") as string
	);
	try {
		sessionStorage.setItem(key, JSON.stringify(open));
	} catch {}
	return open;
}

/**
 * Inline script tag placed right after the sidebar element in the server markup. Built here, not
 * in DocsShell's markup: Vite's dependency scan would read a `<script>` there as a script block
 * (tests/svelte-script-tags.test.ts).
 *
 * The server and the client bundle print `restoreSidebar` differently. The script has run before hydration, so
 * DocsShell ignores Svelte's `hydration_html_changed` for it (#2162).
 */
export function sidebarScript(key: string): string {
	const arg = JSON.stringify(key).replace(/</g, "\\u003c");
	const body = `(${restoreSidebar})(document.currentScript.previousElementSibling,${arg})`;
	return `<script>${body}</script>`;
}
