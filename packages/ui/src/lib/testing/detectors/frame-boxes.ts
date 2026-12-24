/**
 * The two rules of `frame` that judge one box, not the scrolling of the screen (frame.ts is at its length):
 *
 * - `frame-crowded-header` (#2824): more than three controls, or more than two rows of them, between a page title and
 *   its content. A More menu, tabs and the back link are not counted.
 * - `frame-runaway-height` (#2616): a column over two screens tall, more than a screen of it empty, stretched by a
 *   sibling in a scrolling box. Only a column with a peer (a list, or a box of the same class, of the same width beside
 *   it) is judged: a sidebar stretched beside a long page has none and is meant.
 *
 * `setup` puts them on the page's window for `frame`'s own run: `page.evaluate` sends only a function's source.
 */
import type { Finding } from "../detectors.js";

export function setup(): void {
	const w = window as unknown as {
		__caSel: (e: Element) => string;
		__caSeen: (e: Element) => boolean;
		__caBoxes: () => Finding[];
	};
	const crowded = (): Finding[] => {
		// The controls between a title and what it titles.
		const title = [...document.querySelectorAll("h1")].find((h) => w.__caSeen(h));
		const head = title?.closest(".ca-page-shell__header, main header");
		if (!title || !head) return [];
		const CONTROL =
			"button,input:not([type=hidden]),select,textarea,a.ca-btn,[role=button],[role=combobox],[role=switch],[role=radiogroup],[role=group]";
		const controls = [...head.querySelectorAll(CONTROL)].filter(
			(el) =>
				!title.contains(el) &&
				w.__caSeen(el) &&
				el.getBoundingClientRect().height > 1 &&
				!el.closest("nav,[role=tablist],.ca-page-shell__back,.ca-page-shell__more") &&
				!el.matches("[aria-haspopup=menu]") &&
				!el.parentElement?.closest(CONTROL) &&
				!(el.matches("[role=group]") && !el.querySelector("button,input"))
		);
		const under = title.getBoundingClientRect().bottom - 1;
		let rows = 0;
		let low = Number.NEGATIVE_INFINITY;
		for (const r of controls
			.map((el) => el.getBoundingClientRect())
			.sort((a, b) => a.top - b.top)) {
			if (r.top < under) continue;
			if (r.top >= low - 1) rows++;
			low = Math.max(low, r.bottom);
		}
		if (controls.length <= 3 && rows <= 2) return [];
		const r = head.getBoundingClientRect();
		return [
			{
				detector: "frame",
				rule: "frame-crowded-header",
				severity: "warn",
				message: `${controls.length} controls${rows > 2 ? ` in ${rows} rows` : ""} between the title and the content`,
				rect: { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height },
				selector: w.__caSel(head),
			},
		];
	};
	const runaway = (): Finding[] => {
		const out: Finding[] = [];
		const tall = innerHeight;
		// The lowest thing a box holds: its words and the boxes of its children, spacers of a virtual list too.
		const filled = (el: Element, top: number) => {
			let bottom = top;
			for (const n of el.childNodes) {
				let r: DOMRect | undefined;
				if (n instanceof Element) r = n.getBoundingClientRect();
				else if (n.nodeType === 3 && n.nodeValue?.trim()) {
					const range = document.createRange();
					range.selectNodeContents(n);
					r = range.getBoundingClientRect();
				}
				if (r && r.height > 0) bottom = Math.max(bottom, r.bottom);
			}
			return bottom;
		};
		const found: Element[] = [];
		for (const el of document.body.querySelectorAll<HTMLElement>("*")) {
			const r = el.getBoundingClientRect();
			if (r.height <= tall * 2 || r.width <= 0) continue;
			const empty = Math.round(r.bottom - filled(el, r.top));
			if (empty <= tall || el.style.height || el.style.minHeight) continue;
			if (/^(img|svg|canvas|video|iframe|textarea|table)$/i.test(el.tagName)) continue;
			const peer = [...(el.parentElement?.children ?? [])].some(
				(s) =>
					s !== el &&
					s.tagName === el.tagName &&
					// Columns of one kind: lists, or boxes of one class.
					s.className === el.className &&
					(el.className || /^[OU]L$/.test(el.tagName)) &&
					Math.abs(s.getBoundingClientRect().width - r.width) <= r.width / 10
			);
			let box = el.parentElement;
			while (
				box &&
				box !== document.body &&
				!/auto|scroll/.test(getComputedStyle(box).overflowY + getComputedStyle(box).overflowX)
			)
				box = box.parentElement;
			if (!peer || !box || box === document.body || box === document.documentElement) continue;
			if (!w.__caSeen(el) || found.some((f) => f.contains(el))) continue;
			found.push(el);
			out.push({
				detector: "frame",
				rule: "frame-runaway-height",
				severity: "error",
				message: `${Math.round(r.height)}px tall with ${empty}px of it empty`,
				rect: { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height },
				selector: w.__caSel(el),
			});
		}
		return out;
	};
	w.__caBoxes = () => [...crowded(), ...runaway()];
}
