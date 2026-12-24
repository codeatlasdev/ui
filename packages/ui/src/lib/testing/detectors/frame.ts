/**
 * `frame` (#2823, #2618): needless (`frame-needless-scroll`), phantom (`frame-phantom-scroll`) and double scroll
 * (`frame-double-scrollbar`: not a boxed scroller in a long document, nor a sticky side column). Two more rules are
 * in `frame-boxes.ts`. It runs in the page: `page.evaluate` sends only this function's source.
 */
import type { Finding } from "../detectors.js";

export { setup } from "./frame-boxes.js";

export function craftInPage(): Finding[] {
	const w = window as unknown as {
		__caSel: (e: Element) => string;
		__caSeen: (e: Element) => boolean;
		__caBoxes: () => Finding[];
	};
	const out: Finding[] = [];
	const root = document.scrollingElement ?? document.documentElement;
	const tall = innerHeight;
	const style = (el: Element) => getComputedStyle(el);
	const px = (v: string) => Number.parseFloat(v) || 0;
	const extra = (s: CSSStyleDeclaration) =>
		px(s.paddingTop) + px(s.paddingBottom) + px(s.borderTopWidth) + px(s.borderBottomWidth);
	const report = (rule: string, severity: "error" | "warn", el: Element, message: string) => {
		const r = el.getBoundingClientRect();
		out.push({
			detector: "frame",
			rule,
			severity,
			message,
			rect: { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height },
			selector: el === root ? "html" : w.__caSel(el),
		});
	};
	const all = [...document.body.querySelectorAll("*")];
	const over = (el: Element) => el.scrollHeight - el.clientHeight;
	const locked = [root, document.body].some((el) => /hidden|clip/.test(style(el).overflowY));
	const scrolls = (el: Element) =>
		el === root
			? over(el) > 1 && !locked
			: over(el) > 1 && /auto|scroll/.test(style(el).overflowY) && !/^TEXTAREA$/.test(el.tagName);
	const boxes = [root, ...all.filter((el) => el !== root)].filter(
		(el) =>
			scrolls(el) && Math.min(el.clientHeight, tall) > tall / 2 && (el === root || w.__caSeen(el))
	);
	// Two scrollbars: a box inside another, neither held apart by a layer of its own (a sticky column is one).
	const apart = (inner: Element, outer: Element) => {
		for (let n: Element | null = inner; n && n !== outer; n = n.parentElement)
			if (/fixed|sticky/.test(style(n).position) || n.matches("dialog,[role=dialog],[popover]"))
				return true;
		return false;
	};
	for (const inner of boxes) {
		const outer = boxes.find((o) => o !== inner && o.contains(inner) && !apart(inner, o));
		if (outer && over(inner) >= 8 && over(outer) >= 8 && over(outer) <= tall / 2)
			report(
				"frame-double-scrollbar",
				"error",
				inner,
				`two boxes scroll down, one inside ${w.__caSel(outer)}`
			);
	}

	// A screen high box of content-box sizing is its padding taller than the screen.
	let phantom = false;
	if (boxes.includes(root) && over(root) <= 96) {
		for (const el of all) {
			const s = style(el);
			if (s.boxSizing !== "content-box" || px(s.minHeight) < tall - 1) continue;
			if (over(root) > extra(s) + 1 || !w.__caSeen(el)) continue;
			phantom = true;
			report(
				"frame-phantom-scroll",
				"warn",
				el,
				`page scrolls ${over(root)}px: box-sizing: border-box on ${w.__caSel(el)}`
			);
			break;
		}
	}

	// What a box holds, top to bottom: words, pictures, controls and empty boxes, without the room around them.
	const extent = (box: Element) => {
		let top = Number.POSITIVE_INFINITY;
		let bottom = Number.NEGATIVE_INFINITY;
		const add = (r: DOMRect) => {
			if (r.height <= 1 || r.width <= 1) return;
			top = Math.min(top, r.top);
			bottom = Math.max(bottom, r.bottom);
		};
		const walk = (el: Element) => {
			for (const n of el.childNodes) {
				if (n.nodeType === 3 && n.nodeValue?.trim()) {
					const range = document.createRange();
					range.selectNodeContents(n);
					for (const r of range.getClientRects()) add(r);
				}
				if (!(n instanceof Element)) continue;
				const s = style(n);
				if (s.display === "none" || s.position === "fixed" || s.visibility === "hidden") continue;
				const whole =
					/^(img|svg|video|canvas|iframe|input|select|textarea|button|table|hr)$/i.test(
						n.tagName
					) ||
					/auto|scroll|hidden|clip/.test(s.overflowY) ||
					(n as HTMLElement).style?.height ||
					(!n.childNodes.length && px(s.minHeight) < tall / 2);
				if (whole) add(n.getBoundingClientRect());
				else walk(n);
			}
		};
		walk(box === root ? document.body : box);
		return bottom - top;
	};
	// What a fixed bar covers of a box: content under it needs the room.
	const covered = (box: Element) => {
		const r = box === root ? new DOMRect(0, 0, innerWidth, tall) : box.getBoundingClientRect();
		let sum = 0;
		for (const el of all) {
			if (style(el).position !== "fixed" || (box.contains(el) === false && el.contains(box)))
				continue;
			const b = el.getBoundingClientRect();
			if (b.width < r.width / 2 || b.height >= tall / 2 || !w.__caSeen(el)) continue;
			sum += Math.max(0, Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top));
		}
		return sum;
	};
	for (const box of boxes) {
		// The defect is a box as tall as a screen-high `min-height` makes it, not one its content has outgrown.
		const stretched = all.some((el) => {
			const s = style(el);
			const min = px(s.minHeight);
			if (min < tall / 2 || !box.contains(el) || !w.__caSeen(el)) return false;
			const inner = s.boxSizing === "content-box" ? extra(s) : 0;
			return el.getBoundingClientRect().height <= min + inner + 1;
		});
		if (!stretched || (box === root && phantom)) continue;
		const room = Math.min(box.clientHeight, tall) - covered(box);
		const height = extent(box);
		if (height > 0 && height + 32 <= room)
			report(
				"frame-needless-scroll",
				"error",
				box,
				`scrolls ${over(box)}px while its ${Math.round(height)}px of content fit in ${Math.round(room)}px`
			);
	}

	return out.concat(w.__caBoxes());
}
