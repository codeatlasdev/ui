/**
 * `unreachable-content` (#1872): text or a control cut off by a box that clips it on the block axis (`overflow-y:
 * hidden` or `clip`). No gesture scrolls such a box, so what lies past its bottom is out of reach; a script still
 * scrolls it (`scrollIntoView`), which is why a programmatic check misses it. The usual cause is a flex child with
 * `overflow: hidden` (kept for rounded corners) inside a scroll column: `overflow` drops its automatic minimum
 * size to 0 and it shrinks to the column instead of overflowing it.
 *
 * Crops on purpose are left alone: a line clamp, a box the app has scrolled itself (a carousel, a virtual
 * window), a canvas, a carousel, and a box shorter than `minPx` (collapsed). Runs in the page (`page.evaluate`
 * sends only this function's source), so it uses nothing from outside.
 */
import type { Finding } from "../detectors.js";

export function unreachableInPage(minPx: number): Finding[] {
	const sel = (window as unknown as { __caSel: (e: Element) => string }).__caSel;
	const CROP =
		"[data-ca-canvas],[aria-roledescription=carousel],[data-clamp],[hidden],[inert],[aria-hidden=true]";
	const LEAF = "a[href],button,input,select,textarea,[tabindex],img,video";
	const out: Finding[] = [];
	const cut: Element[] = [];
	const seen = (e: Element) => {
		const r = e.getBoundingClientRect();
		const cs = getComputedStyle(e);
		return r.width > 1 && r.height > 1 && cs.visibility === "visible" && cs.display !== "none";
	};
	for (const el of document.body.querySelectorAll("*")) {
		if (!(el instanceof HTMLElement) || cut.some((c) => c.contains(el))) continue;
		const cs = getComputedStyle(el);
		const h = el.clientHeight;
		if (!/hidden|clip/.test(cs.overflowY) || /^\d/.test(cs.webkitLineClamp) || h < minPx) continue;
		if (el.scrollHeight - h <= minPx || el.scrollTop > 0 || el.closest(CROP)) continue;
		const end = el.getBoundingClientRect().top + el.clientTop + h;
		const past = [...el.querySelectorAll("*")].filter(
			(e) =>
				(e.matches(LEAF) ||
					[...e.childNodes].some((n) => n.nodeType === 3 && n.nodeValue?.trim())) &&
				e.getBoundingClientRect().top >= end - 1 &&
				seen(e)
		);
		if (!past.length) continue;
		cut.push(el);
		const name = (past[0].textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 30);
		const r = el.getBoundingClientRect();
		out.push({
			detector: "unreachable-content",
			severity: "error",
			message: `<${el.tagName.toLowerCase()}> cuts ${Math.round(el.scrollHeight - h)}px of its content (overflow-y: ${cs.overflowY}) and no gesture scrolls it: ${name ? `"${name}"` : `<${past[0].tagName.toLowerCase()}>`}${past.length > 1 ? ` and ${past.length - 1} more` : ""} out of reach`,
			rect: { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height },
			selector: sel(el),
		});
	}
	return out;
}
