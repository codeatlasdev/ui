/**
 * `icon-child`, measured (#3077): on any element with an icon beside one line of text, the icon's centre is within
 * 0.5 px of the centre of the capital letters. An icon set on the baseline is 2 to 3 px off.
 *
 * Left alone: an icon above or below its label, or more than 16 px from it; text of two lines or more; a shape
 * taller than 2.5 times the text, and a picture over 1.5 times (an avatar, a thumbnail); an icon in the middle of a
 * sentence; `kbd`, `sup`, `sub` and corner indicators. Runs in the page (`page.evaluate` sends only this function's
 * source), so it uses nothing from outside.
 */
import type { Finding } from "../detectors.js";

export function iconOffCenterInPage(): Finding[] {
	const sel = (window as unknown as { __caSel: (e: Element) => string }).__caSel;
	const APART = "svg,kbd,sup,sub,[data-ca-indicator],[aria-live],script,style";
	const pen = document.createElement("canvas").getContext("2d");
	const out: Finding[] = [];
	for (const icon of document.body.querySelectorAll("svg,img")) {
		if (icon.parentElement?.closest(APART)) continue;
		// A painted box around the glyph is what the eye sees (an icon tile, a checkbox).
		let shape: Element = icon;
		let box = icon.parentElement;
		let label: Text | null = null;
		for (
			let up = 0;
			box && box !== document.body && up < 3 && !label;
			up++, box = box.parentElement
		) {
			const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
			for (
				let n = walker.nextNode() as Text | null;
				n && !label;
				n = walker.nextNode() as Text | null
			)
				if (n.nodeValue?.trim() && !n.parentElement?.closest(APART)) label = n;
			if (label) break;
			const paint = getComputedStyle(box);
			const tile = box.getBoundingClientRect();
			const glyph = icon.getBoundingClientRect();
			// A tile is small: the painted box of a whole field or card is not the icon.
			const small = tile.width <= glyph.width * 2.5 && tile.height <= glyph.height * 2.5;
			if (small && paint.backgroundColor && !/transparent|, 0\)$/.test(paint.backgroundColor))
				shape = box;
		}
		if (!label || !box) continue;
		const range = document.createRange();
		range.selectNodeContents(label);
		const lines = [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1);
		if (lines.length !== 1) continue;
		const [line] = lines;
		const r = shape.getBoundingClientRect();
		const style = getComputedStyle(label.parentElement as Element);
		const size = Number.parseFloat(style.fontSize) || line.height;
		if (r.width < 8 || r.height < 8 || r.height > size * (shape.tagName === "IMG" ? 1.5 : 2.5))
			continue;
		if (Math.min(r.bottom, line.bottom) - Math.max(r.top, line.top) <= r.height / 3) continue;
		// Beside it: not far off, and not on top of it (a hidden label under a field's icon).
		const apart = Math.max(line.left - r.right, r.left - line.right);
		if (apart > 16 || apart < -2) continue;
		const words = (n: ChildNode | null) => n?.nodeType === 3 && !!n.nodeValue?.trim();
		const siblings = [...(icon.parentElement?.childNodes ?? [])].filter((n) => n.nodeType !== 8);
		const at = siblings.indexOf(icon);
		if (words(siblings[at - 1] ?? null) && words(siblings[at + 1] ?? null)) continue;
		let caps = line.top + line.height / 2;
		if (pen) {
			pen.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
			const m = pen.measureText("H");
			const baseline =
				line.top +
				(line.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 +
				m.fontBoundingBoxAscent;
			caps = baseline - m.actualBoundingBoxAscent / 2;
		}
		const off = r.top + r.height / 2 - caps;
		// Half a pixel, and the rounding of a layout unit. Exempt: a row that centres both the icon and the text's line
		// box, whose glyphs a font may set up to 1 px off that middle (the kit's rows in Chromium).
		const mid = r.top + r.height / 2;
		const row = box.getBoundingClientRect();
		const centre = row.top + row.height / 2;
		const centred =
			Math.abs(mid - centre) <= 0.51 && Math.abs(line.top + line.height / 2 - centre) <= 1.01;
		if (Math.abs(off) <= 0.51 || centred) continue;
		const around = box.getBoundingClientRect();
		const name = (label.nodeValue ?? "").trim().replace(/\s+/g, " ").slice(0, 30);
		out.push({
			detector: "icon-off-center",
			severity: "error",
			message: `the icon sits ${Math.round(Math.abs(off) * 10) / 10}px ${off < 0 ? "above" : "below"} the centre of "${name}"`,
			rect: {
				x: around.left + scrollX,
				y: around.top + scrollY,
				width: around.width,
				height: around.height,
			},
			selector: sel(box),
		});
	}
	return out;
}
