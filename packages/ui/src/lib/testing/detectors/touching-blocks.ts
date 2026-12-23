/**
 * `touching-blocks` (#2268): fields or cards stacked with no air between them. A label right under the box of the
 * field above reads as that field's caption, and two rounded cards that touch look like a mistake.
 *
 * Joined on purpose is not a finding: boxes whose touching corners are square (a group, an accordion), the rows of a
 * table or a grid, and check boxes and radios, whose lists are tight. Measured from what is painted, so the padding of
 * a wrapper counts as air. Between fields the measure is proximity: a label is nearer to its own field than to the one
 * above. One finding per column.
 *
 * It runs in the page (`page.evaluate` sends only this function's source), so it uses nothing from outside.
 */
import type { Finding } from "../detectors.js";

export function craftInPage(): Finding[] {
	const w = window as unknown as {
		__caSel: (e: Element) => string;
		__caSeen: (e: Element) => boolean;
	};
	const AIR = 4;
	const FIELD =
		"input:not([type=hidden],[type=checkbox],[type=radio],[type=range],[type=file]),select,textarea,[role=combobox]";
	type Block = {
		el: Element;
		kind: "fields" | "cards";
		top: number;
		bottom: number;
		left: number;
		right: number;
		label: string;
		/** From the label to its own field. */ own: number;
	};
	const clear = (color: string) =>
		/^(transparent|)$|^rgba\(.*,\s*0(\.0+)?\)$|\/\s*0(\.0+)?%?\)$/.test(color);
	const px = (v: string) => Number.parseFloat(v) || 0;

	const painted = (el: Element) => {
		const cs = getComputedStyle(el);
		return (
			!clear(cs.backgroundColor) ||
			!/^(none)?$/.test(cs.boxShadow) ||
			(px(cs.borderTopWidth) > 0 && !clear(cs.borderTopColor))
		);
	};
	/** A wrapper of one field: its label, and the box around the field that is painted (the input itself may be bare). */
	const fieldBlock = (el: Element): Block | null => {
		// A field in an `inert` box is a picture of one: a style sample, the page behind a dialog.
		const fields = (el.matches(FIELD) ? [el] : [...el.querySelectorAll(FIELD)]).filter(
			(f) => w.__caSeen(f) && !f.closest("[inert]")
		);
		if (fields.length !== 1) return null;
		let box = fields[0];
		while (box !== el && !painted(box) && box.parentElement) box = box.parentElement;
		if (!painted(box)) box = fields[0];
		const r = box.getBoundingClientRect();
		const block: Block = {
			el,
			kind: "fields",
			top: r.top,
			bottom: r.bottom,
			left: r.left,
			right: r.right,
			label: "",
			own: 0,
		};
		const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
		for (let n = walker.nextNode(); n; n = walker.nextNode()) {
			if (!n.textContent?.trim() || !n.parentElement || !w.__caSeen(n.parentElement)) continue;
			if (box !== el && box.contains(n)) continue;
			const range = document.createRange();
			range.selectNodeContents(n);
			const text = range.getBoundingClientRect();
			if (!block.label && text.bottom <= r.top + 1) {
				block.label = n.textContent.trim();
				block.own = Math.max(0, r.top - text.bottom);
			}
			block.top = Math.min(block.top, text.top);
			block.bottom = Math.max(block.bottom, text.bottom);
		}
		// With no label above it, square boxes that touch are one joined control.
		return block.label || px(getComputedStyle(box).borderTopLeftRadius) > 0 ? block : null;
	};
	const cardBlock = (el: Element): Block | null => {
		const cs = getComputedStyle(el);
		const r = el.getBoundingClientRect();
		const round = Math.min(px(cs.borderTopLeftRadius), px(cs.borderBottomLeftRadius)) >= 4;
		if (!round || !painted(el) || r.height < 48 || r.width < 160 || !w.__caSeen(el)) return null;
		return {
			el,
			kind: "cards",
			top: r.top,
			bottom: r.bottom,
			left: r.left,
			right: r.right,
			label: "",
			own: 0,
		};
	};

	const out: Finding[] = [];
	for (const parent of document.body.querySelectorAll("*")) {
		if (
			parent.children.length < 2 ||
			parent.closest("table,[role=grid],[role=table],[role=treegrid],svg")
		)
			continue;
		const blocks = [...parent.children]
			.filter((el) => !/^(absolute|fixed)$/.test(getComputedStyle(el).position))
			.map(
				(el) =>
					(el.matches(FIELD) || el.querySelector(FIELD) ? fieldBlock(el) : null) ?? cardBlock(el)
			);
		let first: Block | null = null;
		let count = 0;
		let gap = 0;
		blocks.forEach((b, i) => {
			const a = blocks[i - 1];
			if (!a || !b || a.kind !== b.kind) return;
			const air = b.top - a.bottom;
			const overlap = Math.min(a.right, b.right) - Math.max(a.left, b.left);
			if (air >= Math.max(AIR, b.own) || air < -2 || overlap < (b.right - b.left) / 2) return;
			if (!first) {
				first = b;
				gap = Math.max(0, Math.round(air));
				count = 1;
			}
			count++;
		});
		const at = first as Block | null;
		if (!at) continue;
		const r = at.el.getBoundingClientRect();
		out.push({
			detector: "touching-blocks",
			severity: "error",
			message: at.label
				? `${count} fields too close: the label "${at.label}" is ${gap}px under the field above it and ${Math.round(at.own)}px over its own`
				: `${count} ${at.kind} with ${gap}px between them`,
			rect: { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height },
			selector: w.__caSel(at.el),
		});
	}
	return out;
}
