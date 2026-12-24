// ─── What a screenshot hides: fields, marked elements and PII in the page text ───────────────
import { cardSpans, redactPii } from "./redact.js";

/** What a screenshot leaves out unless `exclude` says otherwise: `FeedbackPanel` carries it. */
export const DEFAULT_EXCLUDE = "[data-ca-feedback-exclude]";

/** Always pixelated: marked elements, passwords, every editable field and frames. */
export const BUILT_IN_MASK =
	'[data-ca-mask], input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="range"]):not([type="color"]):not([type="file"]):not([type="hidden"]):not([type="image"]), textarea, select, [contenteditable]:not([contenteditable="false" i]), iframe';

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

/** A text node made of digits only, and how far its scrolled ancestors moved it: maybe a piece of a card. */
interface Piece {
	node: Text;
	dx: number;
	dy: number;
	digits: string;
}

/** What html-to-image draws under `el`: a slot's assigned nodes, an open shadow root, else the children. */
function drawn(el: Element): Iterable<Node> {
	const assigned = el.tagName === "SLOT" ? (el as HTMLSlotElement).assignedNodes() : [];
	return assigned.length ? assigned : (el.shadowRoot ?? el).childNodes;
}

/**
 * Boxes, in viewport pixels, of everything to hide inside `root`, open shadow roots included: the built-in set
 * plus `extra`, each line of text that holds PII, and a card number split across elements. The picture is drawn
 * with every container scrolled to its start, so content of a scrolled one is covered there too. Reads layout
 * only; nothing in the page is changed. Anything inside `exclude` is skipped: the engine does not draw it.
 */
export function findMaskBoxes(root: HTMLElement, exclude: string, extra?: string): Box[] {
	const out: Box[] = [];
	const skip = `${exclude}, script, style, noscript`;
	const selector = extra ? `${BUILT_IN_MASK}, ${extra}` : BUILT_IN_MASK;
	let run: Piece[] = [];

	/** `dx`/`dy` is the scroll of the ancestors: the box where it is now and where the clone draws it. */
	const push = (r: DOMRect, dx: number, dy: number) => {
		if (!r.width || !r.height) return;
		const b = box(r);
		out.push(b);
		if (dx || dy) out.push({ ...b, x: b.x + dx, y: b.y + dy });
	};
	const maskText = (node: Text, dx: number, dy: number) => {
		const range = document.createRange();
		range.selectNodeContents(node);
		for (const r of range.getClientRects()) push(r, dx, dy);
	};
	const endRun = () => {
		for (const [from, to] of cardSpans(run.map((p) => p.digits)))
			for (const p of run.slice(from, to + 1)) maskText(p.node, p.dx, p.dy);
		run = [];
	};
	const visit = (node: Node, dx: number, dy: number, masked = false) => {
		if (node.nodeType === 3) {
			const value = node.nodeValue ?? "";
			if (!value.trim()) return;
			if (/^[\d\s.-]+$/.test(value))
				run.push({ node: node as Text, dx, dy, digits: value.replace(/\D/g, "") });
			else endRun();
			if (masked || redactPii(value) !== value) maskText(node as Text, dx, dy);
			return;
		}
		if (node.nodeType !== 1) return;
		const el = node as Element;
		if (el.matches(skip)) return;
		if (el.matches(selector)) {
			const r = el.getBoundingClientRect();
			push(r, dx, dy);
			// Without a box of its own (`display: contents`) its content is what has to be covered.
			if (r.width && r.height) return endRun();
			masked = true;
		}
		for (const child of drawn(el)) visit(child, dx + el.scrollLeft, dy + el.scrollTop, masked);
	};

	if (!root.closest(exclude)) visit(root, 0, 0);
	endRun();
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
