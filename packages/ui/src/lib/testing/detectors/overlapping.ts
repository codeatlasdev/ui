/**
 * The second half of `painted-over` (#2803): two boxes of text or controls, both in normal flow, drawn over each
 * other. A layout that lets a long name run under the button beside it is found even though nothing is fixed.
 * Positioned, transformed and `aria-hidden` boxes are stacked on purpose and left out; a box is cut to what its
 * scrolling or clipping ancestors show. Runs in the page, so it uses nothing from outside.
 */
import type { Finding } from "../detectors.js";

export function overlappingInPage(): Finding[] {
	const sel = (window as unknown as { __caSel: (e: Element) => string }).__caSel;
	const out: Finding[] = [];
	if (document.querySelector("dialog:modal, [aria-modal=true]:not([hidden])")) return out;
	const CONTROL = "button, a[href], input:not([type=hidden]), select, textarea, [role=button]";
	type Box = { el: Element; l: number; t: number; r: number; b: number };
	type Frame = { skip: boolean; l: number; t: number; r: number; b: number };
	const frames = new Map<Element, Frame>();
	// What an element lets its content show, and whether it is out of the flow.
	const frame = (e: Element): Frame => {
		const known = frames.get(e);
		if (known) return known;
		const up = e.parentElement
			? frame(e.parentElement)
			: { skip: false, l: -1e9, t: -1e9, r: 1e9, b: 1e9 };
		const cs = getComputedStyle(e);
		const f = { ...up };
		f.skip ||=
			/absolute|fixed|sticky/.test(cs.position) ||
			cs.visibility === "hidden" ||
			(cs.display !== "contents" && e.checkVisibility?.() === false) ||
			(!!cs.opacity && Number(cs.opacity) < 0.1) ||
			(!!cs.transform && cs.transform !== "none") ||
			e.matches("[aria-hidden=true], svg");
		if (!f.skip && /hidden|clip|auto|scroll/.test(`${cs.overflowX} ${cs.overflowY}`)) {
			const r = e.getBoundingClientRect();
			f.l = Math.max(f.l, r.left);
			f.t = Math.max(f.t, r.top);
			f.r = Math.min(f.r, r.right);
			f.b = Math.min(f.b, r.bottom);
		}
		frames.set(e, f);
		return f;
	};
	const boxes: Box[] = [];
	const add = (el: Element, f: Frame, r: DOMRect) => {
		const box = {
			el,
			l: Math.max(r.left, f.l),
			t: Math.max(r.top, f.t),
			r: Math.min(r.right, f.r),
			b: Math.min(r.bottom, f.b),
		};
		if (box.r - box.l > 2 && box.b - box.t > 4) boxes.push(box);
	};
	const range = document.createRange();
	for (const el of document.body.querySelectorAll("*")) {
		const texts = [...el.childNodes].filter((n) => n.nodeType === 3 && n.nodeValue?.trim());
		const control = el.matches(CONTROL);
		if (!control && !texts.length) continue;
		const f = frame(el);
		if (f.skip) continue;
		// A label is its control: one finding, not one for each.
		const owner = el.closest(CONTROL) ?? el;
		// By line box: the bounding box of a link that wraps covers what its neighbours paint.
		if (control) for (const r of el.getClientRects()) add(el, f, r);
		for (const text of texts) {
			range.selectNodeContents(text);
			for (const r of range.getClientRects()) add(owner, f, r);
		}
	}
	boxes.sort((a, b) => a.t - b.t);
	const seen = new Set<Element>();
	for (let i = 0; i < boxes.length && out.length < 10; i++) {
		const a = boxes[i];
		for (let j = i + 1; j < boxes.length && boxes[j].t < a.b; j++) {
			const b = boxes[j];
			if (seen.has(b.el) || a.el.contains(b.el) || b.el.contains(a.el)) continue;
			const w = Math.min(a.r, b.r) - Math.max(a.l, b.l);
			const h = Math.min(a.b, b.b) - b.t;
			// More than a hairline, and more than the leading two lines of text may share.
			if (w <= 2 || h <= Math.max(4, Math.min(a.b - a.t, b.b - b.t) / 4)) continue;
			seen.add(b.el);
			const name = (e: Element) =>
				`${sel(e)} "${(e.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 30)}"`;
			out.push({
				detector: "painted-over",
				severity: "error",
				message: `${name(b.el)} and ${name(a.el)} are drawn over each other by ${Math.round(w)}x${Math.round(h)}px`,
				rect: { x: Math.max(a.l, b.l) + scrollX, y: b.t + scrollY, width: w, height: h },
				selector: sel(b.el),
			});
		}
	}
	return out;
}
