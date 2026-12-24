import type { Finding } from "../detectors.js";
import type { PageHelpers } from "./visible.js";

/**
 * `covered-control` (#2613): a visible button or link whose centre hit-tests to a floating box (fixed or sticky)
 * that is not part of it, so it cannot be pressed. A control under a modal is meant to be, and one a scroll can
 * move clear of the box is not stuck. Self-contained: it is serialised into the page.
 */
export function coveredControlInPage(): Finding[] {
	const { __caSel: sel, __caVisible: visible } = window as unknown as PageHelpers;
	const out: Finding[] = [];
	for (const el of document.querySelectorAll("button, a[href], [role=button]")) {
		if (!visible(el) || el.matches(":disabled")) continue;
		const r = el.getBoundingClientRect();
		const x = r.left + r.width / 2;
		const y = r.top + r.height / 2;
		if (r.width === 0 || x < 0 || y < 0 || x >= window.innerWidth || y >= window.innerHeight)
			continue;
		const hit = document.elementFromPoint(x, y);
		if (!hit || el.contains(hit) || hit.contains(el)) continue;
		if (hit.closest("dialog[open], [aria-modal=true]")) continue;
		let cover: Element | null = hit;
		while (cover && !/fixed|sticky/.test(getComputedStyle(cover).position))
			cover = cover.parentElement;
		if (!cover || cover.contains(el)) continue;
		const c = cover.getBoundingClientRect();
		const top = c.top + c.bottom < window.innerHeight; // a top bar: scrolling back frees it
		let free = false;
		for (let a = el.parentElement; a && !free; a = a.parentElement) {
			const scrolls =
				a === document.documentElement || /auto|scroll/.test(getComputedStyle(a).overflowY);
			if (!scrolls) continue;
			free = top
				? a.scrollTop >= c.bottom - r.top
				: a.scrollHeight - a.clientHeight - a.scrollTop >= r.bottom - c.top;
		}
		if (free) continue;
		const name = (el.getAttribute("aria-label") || el.textContent || "")
			.replace(/\s+/g, " ")
			.trim();
		out.push({
			detector: "covered-control",
			severity: "error",
			message: `"${name.slice(0, 40)}" button is under ${sel(cover)}: dock it with the shell inset (\`--ca-float-bottom\`)`,
			rect: {
				x: r.left + window.scrollX,
				y: r.top + window.scrollY,
				width: r.width,
				height: r.height,
			},
			selector: sel(el),
		});
	}
	return out;
}
