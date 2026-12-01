// ─── What a screenshot hides: fields, marked elements and PII in the page text ───────────────
import { redactPii } from "./redact.js";

/** What a screenshot leaves out unless `exclude` says otherwise: `FeedbackPanel` carries it. */
export const DEFAULT_EXCLUDE = "[data-ca-feedback-exclude]";

/** Always pixelated: marked elements, passwords and every text-like field. */
export const BUILT_IN_MASK =
	'[data-ca-mask], input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="range"]):not([type="color"]):not([type="file"]):not([type="hidden"]):not([type="image"]), textarea, select, [contenteditable=""], [contenteditable="true"]';

export interface Box {
	x: number;
	y: number;
	w: number;
	h: number;
}

const box = (r: DOMRect | DOMRectReadOnly): Box => ({
	x: r.left,
	y: r.top,
	w: r.width,
	h: r.height,
});

/**
 * Boxes, in viewport pixels, of everything to hide inside `root`: the built-in set plus `extra`, and each line
 * of text that holds PII (an e-mail, a CPF, a card). Reads layout only; nothing in the page is changed.
 * Anything inside `exclude` is skipped: the engine does not draw it.
 */
export function findMaskBoxes(root: HTMLElement, exclude: string, extra?: string): Box[] {
	const out: Box[] = [];
	const selector = extra ? `${BUILT_IN_MASK}, ${extra}` : BUILT_IN_MASK;
	const masked = [...root.querySelectorAll<HTMLElement>(selector)].filter(
		(el) => !el.closest(exclude)
	);
	for (const el of masked) {
		const r = el.getBoundingClientRect();
		if (r.width && r.height) out.push(box(r));
	}
	const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
	for (let n = walker.nextNode(); n; n = walker.nextNode()) {
		const parent = n.parentElement;
		const value = n.nodeValue ?? "";
		if (!parent || !value.trim() || parent.closest(`${exclude}, script, style, noscript`)) continue;
		if (masked.some((m) => m.contains(parent)) || redactPii(value) === value) continue;
		const range = document.createRange();
		range.selectNodeContents(n);
		for (const r of range.getClientRects()) if (r.width && r.height) out.push(box(r));
	}
	return out;
}

/** Replaces each box of `canvas` with blocks of their average colour. `origin` is where the canvas starts in the viewport and `scale` its pixels per CSS pixel. Throws on a tainted canvas, which cannot be exported anyway. */
export function pixelate(
	canvas: HTMLCanvasElement,
	boxes: Box[],
	origin: { x: number; y: number },
	scale: number,
	block = 10
): void {
	const g = canvas.getContext("2d", { willReadFrequently: true });
	if (!g) return;
	const step = Math.max(1, Math.round(block * scale));
	for (const b of boxes) {
		const x = Math.max(0, Math.floor((b.x - origin.x) * scale));
		const y = Math.max(0, Math.floor((b.y - origin.y) * scale));
		const w = Math.min(canvas.width - x, Math.ceil(b.w * scale));
		const h = Math.min(canvas.height - y, Math.ceil(b.h * scale));
		if (w <= 0 || h <= 0) continue;
		const { data } = g.getImageData(x, y, w, h);
		for (let by = 0; by < h; by += step) {
			for (let bx = 0; bx < w; bx += step) {
				const bw = Math.min(step, w - bx);
				const bh = Math.min(step, h - by);
				const sum = [0, 0, 0, 0];
				for (let j = 0; j < bh; j++)
					for (let i = 0; i < bw; i++)
						for (let c = 0; c < 4; c++) sum[c] += data[((by + j) * w + bx + i) * 4 + c];
				const n = bw * bh;
				g.fillStyle = `rgba(${Math.round(sum[0] / n)},${Math.round(sum[1] / n)},${Math.round(sum[2] / n)},${sum[3] / n / 255})`;
				// Clear first so a translucent average does not blend with the original it replaces.
				g.clearRect(x + bx, y + by, bw, bh);
				g.fillRect(x + bx, y + by, bw, bh);
			}
		}
	}
}
