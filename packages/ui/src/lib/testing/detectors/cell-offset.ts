/**
 * `cell-offset` (#2237): a column whose values start to the right of their header, by a few pixels, on every row. The
 * usual cause is a button without a fill in the cell: its padding pushes the text in and nothing shows why.
 *
 * What counts as the start of a cell is what a person sees first: its text, or the edge of a painted box around it (a
 * chip, an avatar, an input). Columns that are centred or end-aligned are not judged.
 *
 * It runs in the page (`page.evaluate` sends only this function's source), so it uses nothing from outside.
 */
import type { Finding } from "../detectors.js";

export function cellOffsetInPage(): Finding[] {
	const w = window as unknown as {
		__caSel: (e: Element) => string;
		__caSeen: (e: Element) => boolean;
	};
	const out: Finding[] = [];
	const clear = (color: string) =>
		/^(transparent|)$|^rgba\(.*,\s*0(\.0+)?\)$|\/\s*0(\.0+)?%?\)$/.test(color);
	const painted = (el: Element) => {
		const cs = getComputedStyle(el);
		return (
			/^(IMG|SVG|INPUT|SELECT|CANVAS)$/i.test(el.tagName) ||
			!clear(cs.backgroundColor) ||
			(Number.parseFloat(cs.borderLeftWidth) > 0 && !clear(cs.borderLeftColor))
		);
	};
	/** Where the first thing seen in the cell starts, `null` for an empty cell. */
	const startOf = (cell: Element): number | null => {
		for (const el of cell.querySelectorAll("*"))
			if (painted(el) && el.getBoundingClientRect().width > 1) {
				const before = cell.ownerDocument.createRange();
				before.setStart(cell, 0);
				before.setEndBefore(el);
				if (!before.toString().trim()) return el.getBoundingClientRect().left;
				break;
			}
		const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
		for (let n = walker.nextNode(); n; n = walker.nextNode()) {
			if (!n.textContent?.trim() || !n.parentElement || !w.__caSeen(n.parentElement)) continue;
			const range = document.createRange();
			range.selectNodeContents(n);
			return range.getBoundingClientRect().left;
		}
		return null;
	};
	for (const table of document.querySelectorAll("table")) {
		const heads = [
			...table.querySelectorAll<HTMLTableCellElement>(":scope > thead > tr:first-child > *"),
		];
		const rows = [...table.querySelectorAll(":scope > tbody > tr")];
		if (rows.length < 2 || heads.some((h) => h.colSpan > 1) || !w.__caSeen(table)) continue;
		heads.forEach((head, i) => {
			if (!/^(start|left|-webkit-auto)$/.test(getComputedStyle(head).textAlign)) return;
			const at = startOf(head);
			const cells = rows
				.filter((r) => r.children.length === heads.length)
				.map((r) => r.children[i]);
			// Cards on a phone: the header is not above the values.
			if (at === null || cells.length < 2) return;
			if (/block|grid|flex/.test(getComputedStyle(cells[0]).display)) return;
			const offs = cells.map(startOf).flatMap((x) => (x === null ? [] : [Math.round(x - at)]));
			const off = offs[0];
			if (offs.length < 2 || off < 5 || off > 28 || offs.some((o) => Math.abs(o - off) > 1)) return;
			const r = cells[0].getBoundingClientRect();
			out.push({
				detector: "cell-offset",
				severity: "error",
				message: `the values of "${head.textContent?.trim()}" start ${off}px to the right of their header`,
				rect: { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height },
				selector: w.__caSel(cells[0]),
			});
		});
	}
	return out;
}
