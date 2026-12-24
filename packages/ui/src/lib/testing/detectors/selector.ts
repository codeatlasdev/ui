/**
 * The one selector a finding names its element by (#1757). The detectors run in the page (`page.evaluate` sends only a
 * function's source), so they cannot import a helper: `detect`, `detectPage` and `collectFocusStops` run
 * {@link installSelector} in the page first, and the in-page code calls `window.__caSel`.
 *
 * Four levels of `tag:nth-of-type(i)`, more until the selector matches one element: on a page of alike blocks four
 * levels named several, and the one inspected was not the one measured. A unique id or a `data-testid` ends it early.
 */
export type CaSelector = (el: Element) => string;

/** Defines `window.__caSel` and `window.__caSeen` once. Self-contained: it runs in the page. */
export function installSelector(): void {
	const w = window as unknown as {
		__caSel?: CaSelector;
		__caSeen?: (el: Element) => boolean;
	};
	if (w.__caSel) return;
	// Text a person can see: not hidden, and not in a visually hidden box, on it or on an ancestor (`ca-sr-only` and
	// its relatives: clipped to a pixel, where every letter wraps and runs past the control that holds it).
	w.__caSeen = (el) => {
		const own = getComputedStyle(el);
		if (own.visibility === "hidden" || own.visibility === "collapse" || el.closest("[hidden]"))
			return false;
		for (let n: Element | null = el; n && n !== document.body; n = n.parentElement) {
			const cs = getComputedStyle(n);
			if (cs.display === "none" || cs.opacity === "0") return false;
			if (cs.clipPath === "inset(50%)" || cs.clipPath === "inset(100%)") return false;
			const r = n.getBoundingClientRect();
			if (r.width <= 1 && r.height <= 1 && cs.overflowX !== "visible") return false;
		}
		return true;
	};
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
