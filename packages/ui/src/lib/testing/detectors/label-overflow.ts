/**
 * `label-overflow` (#1783): a button, tab or button-like link whose own label or icon runs past its border,
 * painted over the edge or clipped by it. An equal-width grid of actions squeezed onto a phone does this, and
 * `control-wrap` misses it because the label stays on one line. Only in-flow content counts: a badge or a ripple
 * positioned outside the box on purpose is not the label, nor is text only a screen reader gets (#2215).
 *
 * It runs in the page (`page.evaluate` sends only this function's source), so it uses nothing from outside.
 */
import type { Finding } from "../detectors.js";

export function labelOverflowInPage(): Finding[] {
	const CTRL = "button,[role=button],[role=tab],[role=menuitem],a[href].ca-btn";
	const shown = (el: Element) => {
		const r = el.getBoundingClientRect();
		const cs = getComputedStyle(el);
		return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none";
	};
	const w = window as unknown as {
		__caSel: (e: Element) => string;
		__caSeen: (e: Element) => boolean;
	};
	const out: Finding[] = [];
	for (const el of document.body.querySelectorAll(CTRL)) {
		const label = el.textContent?.trim() ?? "";
		if (!label || !shown(el)) continue;
		const r = el.getBoundingClientRect();
		const cs = getComputedStyle(el);
		const lo = r.left + Number.parseFloat(cs.borderLeftWidth);
		const hi = r.right - Number.parseFloat(cs.borderRightWidth);
		const parts: DOMRect[] = [];
		const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
		for (let n = walk.nextNode(); n; n = walk.nextNode()) {
			if (!n.nodeValue?.trim() || !n.parentElement || !w.__caSeen(n.parentElement)) continue;
			const range = document.createRange();
			range.selectNodeContents(n);
			parts.push(...[...range.getClientRects()].filter((x) => x.width > 0));
		}
		for (const c of el.querySelectorAll("svg,img"))
			if (shown(c) && !/^(absolute|fixed)$/.test(getComputedStyle(c).position))
				parts.push(c.getBoundingClientRect());
		const spill = Math.max(0, ...parts.map((p) => Math.max(lo - p.left, p.right - hi)));
		if (spill <= 1) continue;
		out.push({
			detector: "label-overflow",
			severity: "error",
			message: `"${label.slice(0, 40)}" runs ${Math.round(spill)}px past the edge of its ${Math.round(r.width)}px control`,
			rect: { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height },
			selector: w.__caSel(el),
		});
	}
	return out;
}
