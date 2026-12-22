/**
 * `outside-nav` (#2238): text of a sidebar or a navigation bar painted past its side, over the page or off the window.
 * The usual case is a sidebar folded to a rail with the wordmark and the search label still in it.
 *
 * Text cut by a box on the way (`overflow` other than `visible`) is not painted outside, and a layer placed over the
 * page on purpose (a menu, a tooltip: absolute or fixed) is not the bar's own content. One finding per bar.
 *
 * It runs in the page (`page.evaluate` sends only this function's source), so it uses nothing from outside.
 */
import type { Finding } from "../detectors.js";

export function outsideNavInPage(): Finding[] {
	const w = window as unknown as {
		__caSel: (e: Element) => string;
		__caSeen: (e: Element) => boolean;
	};
	/** Whether the element belongs to the bar and nothing between the two cuts it or lifts it off. */
	const spills = (el: Element, nav: Element) => {
		for (let n: Element | null = el; n; n = n === nav ? null : n.parentElement) {
			const cs = getComputedStyle(n);
			if (!/^(visible|)$/.test(cs.overflowX)) return false;
			if (n !== nav && (/^(absolute|fixed)$/.test(cs.position) || n.matches("[popover],dialog")))
				return false;
		}
		return true;
	};
	const out: Finding[] = [];
	for (const nav of document.body.querySelectorAll("nav,aside,[role=navigation]")) {
		const bar = nav.getBoundingClientRect();
		if (bar.width < 24 || !w.__caSeen(nav)) continue;
		const hits: { el: Element; text: string; by: number }[] = [];
		const walker = document.createTreeWalker(nav, NodeFilter.SHOW_TEXT);
		for (let n = walker.nextNode(); n; n = walker.nextNode()) {
			const el = n.parentElement;
			const text = n.textContent?.trim() ?? "";
			if (!text || !el || el.closest("nav,aside,[role=navigation]") !== nav) continue;
			const range = document.createRange();
			range.selectNodeContents(n);
			const r = range.getBoundingClientRect();
			const by = Math.round(Math.max(bar.left - r.left, r.right - bar.right));
			if (r.width && by > 2 && w.__caSeen(el) && spills(el, nav)) hits.push({ el, text, by });
		}
		if (!hits.length) continue;
		const worst = hits.reduce((a, b) => (b.by > a.by ? b : a));
		const r = worst.el.getBoundingClientRect();
		const many = hits.length > 1;
		out.push({
			detector: "outside-nav",
			severity: "error",
			message: `"${worst.text.slice(0, 40)}"${many ? ` and ${hits.length - 1} more are` : " is"} painted ${worst.by}px outside ${many ? "their" : "its"} ${Math.round(bar.width)}px ${nav.localName}`,
			rect: { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height },
			selector: w.__caSel(worst.el),
		});
	}
	return out;
}
