/**
 * `see-through-bar` (#2247): a bar, a header cell or a panel that stays in place while text scrolls under it, with a
 * fill a person can read through and no blur behind it. Two texts on top of each other are both unreadable.
 *
 * The fill is what the box and its `::before`/`::after` paint together. A fully transparent box is left alone (a header
 * laid over a hero on purpose turns solid on scroll), and so is one with a gradient, whose alpha cannot be read.
 *
 * It runs in the page (`page.evaluate` sends only this function's source), so it uses nothing from outside.
 */
import type { Finding } from "../detectors.js";

export function seeThroughBarInPage(): Finding[] {
	const w = window as unknown as {
		__caSel: (e: Element) => string;
		__caSeen: (e: Element) => boolean;
	};
	const out: Finding[] = [];
	const alphaOf = (color: string) => {
		const m = /(?:\/\s*|rgba\((?:[^,]+,){3}\s*)([\d.]+)(%?)\s*\)$/.exec(color);
		return m ? Number(m[1]) / (m[2] ? 100 : 1) : 1;
	};
	const scrolls = (el: Element, fixed: boolean) => {
		for (let p = fixed ? null : el.parentElement; p && p !== document.body; p = p.parentElement)
			if (/auto|scroll|hidden/.test(getComputedStyle(p).overflowY))
				return p.scrollHeight > p.clientHeight + 1;
		return document.documentElement.scrollHeight > innerHeight + 1;
	};
	/** Something in the same track scrolls under a sticky box: text beside it (a pinned picture and its story) does not. */
	const covers = (el: Element) => {
		if (el.closest("table")) return true;
		const r = el.getBoundingClientRect();
		return [...(el.parentElement?.children ?? [])].some((s) => {
			const q = s.getBoundingClientRect();
			return s !== el && q.height > 0 && Math.min(r.right, q.right) - Math.max(r.left, q.left) > 8;
		});
	};
	const found: Element[] = [];
	for (const el of document.body.querySelectorAll("*")) {
		const cs = getComputedStyle(el);
		if (cs.position !== "sticky" && cs.position !== "fixed") continue;
		if (cs.pointerEvents === "none" || el.closest("dialog,[role=dialog],[popover]")) continue;
		if (!el.textContent?.trim() || !w.__caSeen(el) || found.some((f) => f.contains(el))) continue;
		const layers = [cs, getComputedStyle(el, "::before"), getComputedStyle(el, "::after")].filter(
			(s, i) => i === 0 || (s.content !== "none" && s.position === "absolute")
		);
		const blurred = layers.some(
			(s) =>
				(s.backdropFilter || s.getPropertyValue("-webkit-backdrop-filter") || "none") !== "none"
		);
		if (blurred || layers.some((s) => s.backgroundImage !== "none" && s.backgroundImage !== ""))
			continue;
		const clear = layers.reduce((left, s) => left * (1 - alphaOf(s.backgroundColor)), 1);
		const fill = (1 - clear) * Number(cs.opacity || 1);
		if (fill < 0.05 || fill >= 0.9 || !scrolls(el, cs.position === "fixed")) continue;
		if (cs.position === "sticky" && !covers(el)) continue;
		found.push(el);
		const r = el.getBoundingClientRect();
		out.push({
			detector: "see-through-bar",
			severity: "error",
			message: `a ${cs.position} box covers ${Math.round(fill * 100)}% of what scrolls under it, with no blur`,
			rect: { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height },
			selector: w.__caSel(el),
		});
	}
	return out;
}
