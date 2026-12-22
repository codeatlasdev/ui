import { clamp01 } from "../utils/math.js";

// ─── Annotation geometry, in fractions of the picture (0..1) so it does not depend on its size ─
export type Point = { x: number; y: number };
export type Shape =
	| { kind: "rect"; a: Point; b: Point }
	| { kind: "hide"; a: Point; b: Point }
	| { kind: "arrow"; a: Point; b: Point }
	| { kind: "text"; at: Point; text: string };

/** The box between two corners, whichever way the drag went. */
export function normalizeRect(a: Point, b: Point): { x: number; y: number; w: number; h: number } {
	return {
		x: Math.min(a.x, b.x),
		y: Math.min(a.y, b.y),
		w: Math.abs(a.x - b.x),
		h: Math.abs(a.y - b.y),
	};
}

/** The box in pixels of a `w` by `h` picture, grown to whole pixels: a blended edge would let through what it hides. */
export function pixelBox(a: Point, b: Point, w: number, h: number) {
	const r = normalizeRect(a, b);
	const x = Math.floor(r.x * w);
	const y = Math.floor(r.y * h);
	return { x, y, w: Math.ceil((r.x + r.w) * w) - x, h: Math.ceil((r.y + r.h) * h) - y };
}

/** The pointer after an arrow key: 1% of the picture, 10% with Shift, kept inside it. Another key leaves it. */
export function moveCursor(p: Point, key: string, shift: boolean): Point {
	const step = shift ? 0.1 : 0.01;
	const dx = key === "ArrowRight" ? step : key === "ArrowLeft" ? -step : 0;
	const dy = key === "ArrowDown" ? step : key === "ArrowUp" ? -step : 0;
	if (!dx && !dy) return p;
	return { x: clamp01(p.x + dx), y: clamp01(p.y + dy) };
}

/** The two barbs of an arrow from `a` to `b`, `size` long, 25 degrees either side of the shaft. */
export function arrowHead(a: Point, b: Point, size: number): [Point, Point] {
	const angle = Math.atan2(b.y - a.y, b.x - a.x);
	const barb = (turn: number): Point => ({
		x: b.x - size * Math.cos(angle + turn),
		y: b.y - size * Math.sin(angle + turn),
	});
	const spread = Math.PI / 7.2;
	return [barb(spread), barb(-spread)];
}

/** The colour of every annotation: it must read on any screenshot, so it is a fixed red, not a theme token. */
export const ANNOTATION_COLOR = "#e5322b";

/** The box that hides part of the picture: opaque and the same in every theme. */
export const HIDE_COLOR = "#111111";

/** Stroke width and type size for a picture `w` px wide. */
export const strokeFor = (w: number): number => Math.max(2, Math.round(w / 220));
export const fontFor = (h: number): number => Math.max(14, Math.round(h / 28));

/** Drawing order: every Hide box last, so nothing drawn later reaches over what it hides. */
export const stacked = (shapes: readonly Shape[]): Shape[] =>
	[...shapes].sort((a, b) => Number(a.kind === "hide") - Number(b.kind === "hide"));

/** Paints `shapes` (fractions of the picture) onto a canvas context `w` by `h` px. */
export function drawShapes(
	g: CanvasRenderingContext2D,
	shapes: readonly Shape[],
	w: number,
	h: number
): void {
	g.lineWidth = strokeFor(w);
	g.lineJoin = g.lineCap = "round";
	g.strokeStyle = g.fillStyle = ANNOTATION_COLOR;
	for (const s of stacked(shapes)) {
		if (s.kind === "hide") {
			const r = pixelBox(s.a, s.b, w, h);
			g.fillStyle = HIDE_COLOR;
			g.fillRect(r.x, r.y, r.w, r.h);
			g.fillStyle = ANNOTATION_COLOR;
		} else if (s.kind === "rect") {
			const r = normalizeRect(s.a, s.b);
			g.strokeRect(r.x * w, r.y * h, r.w * w, r.h * h);
		} else if (s.kind === "arrow") {
			const a = { x: s.a.x * w, y: s.a.y * h };
			const b = { x: s.b.x * w, y: s.b.y * h };
			const [l, r] = arrowHead(a, b, strokeFor(w) * 5);
			g.beginPath();
			g.moveTo(a.x, a.y);
			g.lineTo(b.x, b.y);
			g.moveTo(l.x, l.y);
			g.lineTo(b.x, b.y);
			g.lineTo(r.x, r.y);
			g.stroke();
		} else {
			g.font = `700 ${fontFor(h)}px system-ui, sans-serif`;
			g.textBaseline = "top";
			g.lineWidth = Math.max(3, fontFor(h) / 5);
			g.strokeStyle = "#fff";
			g.strokeText(s.text, s.at.x * w, s.at.y * h);
			g.fillText(s.text, s.at.x * w, s.at.y * h);
			g.lineWidth = strokeFor(w);
			g.strokeStyle = ANNOTATION_COLOR;
		}
	}
}

/** The picture at `src` with `shapes` drawn on it, as a PNG. */
export async function renderAnnotated(src: string, shapes: readonly Shape[]): Promise<Blob> {
	const img = new Image();
	img.src = src;
	await img.decode();
	const c = document.createElement("canvas");
	c.width = img.naturalWidth;
	c.height = img.naturalHeight;
	const g = c.getContext("2d");
	if (!g) throw new Error("canvas unavailable");
	g.drawImage(img, 0, 0);
	drawShapes(g, shapes, c.width, c.height);
	return await new Promise<Blob>((resolve, reject) =>
		c.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/png")
	);
}
