/**
 * `icon-off-center` (#3077): an icon and the label of one control whose centres differ by more than 1 px, the look
 * of an icon set on the text's baseline. An icon above or below its label (no shared line) is a column, not a fault.
 * Runs in the page (`page.evaluate` sends only this function's source), so it uses nothing from outside.
 */
import type { Finding } from "../detectors.js";

export function iconOffCenterInPage(): Finding[] {
	const sel = (window as unknown as { __caSel: (e: Element) => string }).__caSel;
	const CONTROL = "button,a[href],summary,[role=button],[role=tab],[role^=menuitem],[role=option]";
	const out: Finding[] = [];
	for (const control of document.body.querySelectorAll(CONTROL)) {
		const walker = document.createTreeWalker(control, NodeFilter.SHOW_TEXT);
		const lines: DOMRect[] = [];
		let label = "";
		for (let n = walker.nextNode(); n; n = walker.nextNode()) {
			// A badge, a count or a shortcut has a box of its own: only the label sets the line.
			if (!n.nodeValue?.trim() || n.parentElement?.closest("svg,kbd,[data-ca-indicator]")) continue;
			const range = document.createRange();
			range.selectNodeContents(n);
			const rects = [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1);
			if (!rects.length) continue;
			lines.push(...rects);
			label = n.nodeValue.trim().replace(/\s+/g, " ").slice(0, 30);
			break;
		}
		if (!lines.length) continue;
		const top = Math.min(...lines.map((r) => r.top));
		const bottom = Math.max(...lines.map((r) => r.bottom));
		for (const icon of control.querySelectorAll("svg")) {
			const r = icon.getBoundingClientRect();
			if (r.width < 8 || r.height < 8 || r.height > 48) continue;
			// Beside the label: it shares more than a third of its height with the text.
			if (Math.min(r.bottom, bottom) - Math.max(r.top, top) <= r.height / 3) continue;
			const mid = r.top + r.height / 2;
			// The whole block, or one of its lines (an icon pinned to the first line of a wrapped label).
			const off = [{ top, height: bottom - top }, ...lines]
				.map((l) => mid - (l.top + l.height / 2))
				.sort((a, b) => Math.abs(a) - Math.abs(b))[0];
			if (Math.abs(off) <= 1) continue;
			const box = control.getBoundingClientRect();
			out.push({
				detector: "icon-off-center",
				severity: "warn",
				message: `the icon sits ${Math.round(Math.abs(off))}px ${off < 0 ? "above" : "below"} the centre of "${label}"`,
				rect: { x: box.left + scrollX, y: box.top + scrollY, width: box.width, height: box.height },
				selector: sel(control),
			});
			break;
		}
	}
	return out;
}
