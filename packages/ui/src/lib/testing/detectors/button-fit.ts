/**
 * `button-fit` (#3056): on a phone, a button is whole. Two ways it is not:
 *
 * - its box crosses the side of the window and the page clips what is past it (`overflow-x: clip` on the root), so
 *   nothing scrolls and `sideways-scroll` has nothing to report;
 * - its short label breaks into two lines, and the last word sits alone against the edge of the pill.
 *
 * A strip that scrolls, a track that moves, a card, a question that opens and a sentence are left alone, and so is
 * every wrap when the person asked for large text: there it is the right answer (WCAG 1.4.4).
 *
 * It runs in the page (`page.evaluate` sends only this function's source), so it uses nothing from outside.
 */
import type { Finding } from "../detectors.js";

export function craftInPage(): Finding[] {
	const w = window as unknown as {
		__caSel: (e: Element) => string;
		__caSeen: (e: Element) => boolean;
	};
	const out: Finding[] = [];
	const root = document.documentElement;
	const width = root.clientWidth || innerWidth;
	if (innerWidth >= 600) return out;
	const large = Number.parseFloat(getComputedStyle(root).fontSize) > 20;
	const slides = root.scrollWidth > width + 1;
	const clear = (c: string) => !c || /^transparent$|^rgba\(.*, ?0\)$|\/ ?0\)$/.test(c);
	const moves = (el: Element) => {
		for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
			const cs = getComputedStyle(p);
			if (/auto|scroll/.test(cs.overflowX) || (cs.transform && cs.transform !== "none"))
				return true;
		}
		return false;
	};
	for (const el of document.body.querySelectorAll("button,a[href],[role=button]")) {
		const cs = getComputedStyle(el);
		const drawn =
			!clear(cs.backgroundColor) ||
			(cs.borderTopStyle !== "none" && Number.parseFloat(cs.borderTopWidth) > 0);
		if (!drawn || el.closest("[aria-hidden=true],[inert]") || !w.__caSeen(el)) continue;
		const r = el.getBoundingClientRect();
		if (!r.width || r.right <= 0 || r.left >= width) continue;
		const texts: Text[] = [];
		const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
		for (let n = walk.nextNode(); n; n = walk.nextNode())
			if (n.nodeValue?.trim() && n.parentElement && w.__caSeen(n.parentElement))
				texts.push(n as Text);
		const label = texts.map((t) => t.nodeValue?.trim()).join(" ");
		const name = (label || el.getAttribute("aria-label") || "").replace(/\s+/g, " ");
		const past = Math.round(Math.max(r.right - width, -r.left));
		let why = "";
		if (past > 1 && !slides && !moves(el))
			why = `runs ${past}px past the window: shorten it on a phone or let the row shrink`;
		else if (
			!large &&
			texts.length === 1 &&
			name.split(" ").length <= 6 &&
			!el.matches("[aria-expanded],[role]:not([role=button])")
		) {
			const range = document.createRange();
			range.selectNodeContents(texts[0]);
			const size = Number.parseFloat(getComputedStyle(texts[0].parentElement ?? el).fontSize) || 16;
			let lines = 0;
			let last = Number.NEGATIVE_INFINITY;
			for (const { top, width: across } of range.getClientRects())
				if (across && top - last > size / 2) {
					lines++;
					last = top;
				}
			if (lines > 1)
				why = `breaks into ${lines} lines: shorten it, or shrink its padding and font size with the width`;
		}
		if (!why) continue;
		out.push({
			detector: "button-fit",
			severity: "error",
			message: `"${name.slice(0, 40)}" ${why}`,
			rect: { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height },
			selector: w.__caSel(el),
		});
	}
	return out;
}
