/**
 * `painted-over` (#1846): the text of a fixed or sticky bar painted over by an opaque box that takes no pointer
 * events. A hit test (`elementFromPoint`, what `focus-obscured` and the layout audit's `covered` use) skips a box
 * with `pointer-events: none`, so a decorative band over a bottom navigation reads as "not covered" while its
 * labels are gone. The usual cause is a stacking context: the bar's `z-index` only counts inside an ancestor with
 * `view-transition-name`, `transform`, `filter` or `contain: paint`, and the band outranks that ancestor.
 *
 * It samples `elementsFromPoint` at the middle of each label with `pointer-events: auto` forced on everything (a
 * probe stylesheet it removes), so the list is the paint order; the first box above the label that is not its
 * ancestor and has an opaque background is reported. Skipped while a modal is open: its backdrop covers the page
 * on purpose. Runs in the page (`page.evaluate` sends only this function's source), so it uses nothing from outside.
 */
import type { Finding } from "../detectors.js";

export function paintedOverInPage(): Finding[] {
	const sel = (window as unknown as { __caSel: (e: Element) => string }).__caSel;
	const out: Finding[] = [];
	if (document.querySelector("dialog:modal, [aria-modal=true]:not([hidden])")) return out;
	const pinned = (e: Element) => {
		for (let a: Element | null = e; a; a = a.parentElement)
			if (/fixed|sticky/.test(getComputedStyle(a).position)) return true;
		return false;
	};
	const alpha = (c: string) => {
		if (c === "transparent") return 0;
		const m = /\/\s*([\d.]+)(%?)\s*\)$/.exec(c) ?? /^rgba\((?:[^,]+,){3}\s*([\d.]+)(%?)\)$/.exec(c);
		return m ? Number(m[1]) / (m[2] ? 100 : 1) : 1;
	};
	const opaque = (e: Element) => {
		const cs = getComputedStyle(e);
		return (
			cs.visibility === "visible" && Number(cs.opacity) >= 0.9 && alpha(cs.backgroundColor) >= 0.9
		);
	};
	const hits: [Element, Element][] = [];
	const probe = document.createElement("style");
	probe.textContent = "*, *::before, *::after { pointer-events: auto !important; }";
	document.head.append(probe);
	try {
		for (const el of document.body.querySelectorAll("*")) {
			const own = [...el.childNodes].find((n) => n.nodeType === 3 && n.nodeValue?.trim());
			if (!own || !pinned(el)) continue;
			const range = document.createRange();
			range.selectNodeContents(own);
			const r = [...range.getClientRects()].find((x) => x.width > 1 && x.height > 1);
			if (!r) continue;
			const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
			if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
			for (const top of document.elementsFromPoint(x, y)) {
				if (top === el || top.contains(el)) break;
				if (!el.contains(top) && opaque(top)) {
					hits.push([el, top]);
					break;
				}
			}
		}
	} finally {
		probe.remove();
	}
	// One finding per covering box, naming its first label. A box a hit test sees is left to `focus-obscured`.
	const by = new Map<Element, Element[]>();
	for (const [el, b] of hits)
		if (getComputedStyle(b).pointerEvents === "none") by.set(b, [...(by.get(b) ?? []), el]);
	for (const [cover, labels] of by) {
		const el = labels[0];
		const r = el.getBoundingClientRect();
		const more = labels.length > 1 ? ` and ${labels.length - 1} more labels` : "";
		out.push({
			detector: "painted-over",
			severity: "error",
			message: `"${(el.textContent ?? "").trim().slice(0, 30)}"${more} of a fixed bar painted over by ${sel(cover)} (pointer-events: none, so a hit test misses it)`,
			rect: { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height },
			selector: sel(el),
		});
	}
	return out;
}
