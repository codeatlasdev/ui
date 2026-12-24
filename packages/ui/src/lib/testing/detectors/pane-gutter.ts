/**
 * `pane-gutter` (#2607): `gutter` judges phones only, and a region laid out inside a full height shell can lose the
 * page gutter on a wide screen: text glued to the sidebar, a card cut by the window. Text, buttons, fields and cards
 * of `<main>` stay 12 px from an edge of the pane that is also the end of what one sees (the window, a sidebar, a
 * panel), and inside the window.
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
	const main = document.querySelector("main");
	// Phones are `gutter`'s.
	if (!main || innerWidth <= 768) return out;
	// A `main` with no box (`display: contents`) fills the one around it.
	let box: Element = main;
	while (!box.getBoundingClientRect().width && box.parentElement) box = box.parentElement;
	const pane = box.getBoundingClientRect();
	/** An edge of `main` is an edge one sees when the window ends there or something else is painted past it. */
	const boundary = (x: number, window: boolean) => {
		if (window) return true;
		const past = document.elementFromPoint?.(
			x,
			Math.min(innerHeight - 8, pane.top + pane.height / 2)
		);
		return !!past && !past.contains(main) && !main.contains(past);
	};
	const sides = {
		left: boundary(pane.left - 4, pane.left <= 12),
		right: boundary(
			pane.right + 4,
			pane.right >= (document.documentElement.clientWidth || innerWidth) - 12
		),
	};
	// Framed or scrolled regions keep their own edges.
	const OWN =
		"table,nav,dialog,[role=dialog],[role=alertdialog],[role=menu],[role=listbox],[popover],[role=grid],[data-ca-bleed],[data-ca-audit-ignore^=pane-gutter]";
	const scrolls = (el: Element) => {
		for (let p: Element | null = el; p && p !== main; p = p.parentElement) {
			const cs = getComputedStyle(p);
			if (/auto|scroll/.test(cs.overflowX) || cs.position === "fixed" || cs.position === "absolute")
				return true;
		}
		return false;
	};
	const found: Element[] = [];
	const width = document.documentElement.clientWidth || innerWidth;
	for (const el of main.querySelectorAll("*")) {
		const card = el.classList.contains("ca-card");
		const control = /^(BUTTON|INPUT|SELECT|TEXTAREA)$/.test(el.tagName);
		const texts = [...el.childNodes].filter((n) => n.nodeType === 3 && n.nodeValue?.trim());
		if (!(card || control || texts.length) || !w.__caSeen(el) || el.closest(OWN)) continue;
		if (found.some((f) => f.contains(el)) || scrolls(el)) continue;
		let r = el.getBoundingClientRect();
		// A full width block of text is measured by its words.
		if (!card && !control) {
			const range = document.createRange();
			range.selectNodeContents(el);
			r = range.getBoundingClientRect?.() ?? r;
		}
		if (!r.width) continue;
		const past = r.right - width;
		const gap = Math.min(
			sides.left ? r.left - pane.left : Number.POSITIVE_INFINITY,
			sides.right ? pane.right - r.right : Number.POSITIVE_INFINITY
		);
		if (past <= 1 && gap >= 12) continue;
		found.push(el);
		const what = card ? "Card" : control ? "Control" : "Text";
		out.push({
			detector: "pane-gutter",
			severity: "error",
			message:
				past > 1
					? `${what} is ${Math.round(past)}px past the window with nothing that scrolls to it. Let it shrink (\`min-width: 0\`) or wrap.`
					: `${what} is ${Math.max(0, Math.round(gap))}px from the pane edge. Keep the page gutter: render it inside PageShell content or pad with --ca-page-px.`,
			rect: { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height },
			selector: w.__caSel(el),
		});
		if (out.length === 5) break;
	}
	return out;
}
