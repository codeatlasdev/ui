/**
 * The one selector a finding names its element by (#1757). The detectors run in the page (`page.evaluate` sends only a
 * function's source), so they cannot import a helper: `detect`, `detectPage` and `collectFocusStops` run
 * {@link installSelector} in the page first, and the in-page code calls `window.__caSel`.
 *
 * Four levels of `tag:nth-of-type(i)`, more until the selector matches one element: on a page of alike blocks four
 * levels named several, and the one inspected was not the one measured. A unique id or a `data-testid` ends it early.
 */
export type CaSelector = (el: Element) => string;

/** Defines `window.__caSel` once. Self-contained: it runs in the page. */
export function installSelector(): void {
	const w = window as unknown as { __caSel?: CaSelector };
	if (w.__caSel) return;
	const one = (s: string) => document.querySelectorAll(s).length === 1;
	w.__caSel = (el) => {
		if (el.id && one(`#${CSS.escape(el.id)}`)) return `#${CSS.escape(el.id)}`;
		const parts: string[] = [];
		for (let n: Element | null = el; n && n !== document.documentElement; n = n.parentElement) {
			const t = n.getAttribute("data-testid");
			if (t) {
				parts.unshift(`[data-testid="${t}"]`);
				break;
			}
			let i = 1;
			for (let s = n.previousElementSibling; s; s = s.previousElementSibling)
				if (s.tagName === n.tagName) i++;
			parts.unshift(`${n.tagName.toLowerCase()}:nth-of-type(${i})`);
			if (parts.length >= 4 && one(parts.join(" > "))) break;
		}
		return parts.join(" > ");
	};
}
