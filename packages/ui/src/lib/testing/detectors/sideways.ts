/**
 * `sideways-scroll` (#1736): the document is wider than its window, at any width. `detect` runs it first, as
 * the cause of the gutter and cut-text findings that a page wider than its window also produces.
 *
 * The box named is the outermost one wider than its parent's box (a grid track sized by its widest child, a
 * fixed width), not the descendants it carries past the edge. A box that scrolls inside itself holds what
 * overflows it, so neither it nor its content is a cause.
 *
 * It runs in the page (`page.evaluate` sends only this function's source), so it uses nothing from outside.
 */
import type { Finding } from "../detectors.js";

export function sidewaysInPage(): Finding[] {
	const de = document.documentElement;
	const vw = de.clientWidth;
	const reach = de.scrollWidth - vw;
	if (reach <= 1) return [];
	const out = (el: Element | null) => !!el && el.getBoundingClientRect().right > vw + 1;
	// The box an element sits in: a `display: contents` wrapper (a hydration island) has none (#1751).
	const boxOf = (el: Element) => {
		let p = el.parentElement;
		while (p && p !== document.body && getComputedStyle(p).display === "contents")
			p = p.parentElement;
		return p;
	};
	let cause: Element | null = null;
	for (const el of document.body.querySelectorAll("*")) {
		const cs = getComputedStyle(el);
		if (cs.display === "none" || cs.position === "fixed" || !out(el)) continue;
		if (boxOf(el) !== document.body && out(boxOf(el))) continue;
		let held = false;
		for (let a = el.parentElement; a && a !== document.body; a = a.parentElement)
			held ||= getComputedStyle(a).overflowX !== "visible";
		if (!held && (!cause || el.getBoundingClientRect().right > cause.getBoundingClientRect().right))
			cause = el;
	}
	const parts: string[] = [];
	for (let n = cause; n && n !== de && parts.length < 4; n = n.parentElement)
		parts.unshift(
			`${n.tagName.toLowerCase()}:nth-of-type(${[...(n.parentElement?.children ?? [])].filter((c) => c.tagName === n?.tagName).indexOf(n) + 1})`
		);
	const selector = parts.join(" > ");
	const r = cause?.getBoundingClientRect();
	const p = cause && boxOf(cause)?.getBoundingClientRect();
	return [
		{
			detector: "sideways-scroll",
			severity: "error",
			message: `the page scrolls sideways by ${Math.round(reach)}px at ${vw}px wide${r && p ? `: ${selector} is ${Math.round(r.width)}px wide in a ${Math.round(p.width)}px box` : ""}`,
			rect: r
				? { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height }
				: { x: 0, y: 0, width: de.scrollWidth, height: innerHeight },
			...(cause ? { selector } : {}),
		},
	];
}
