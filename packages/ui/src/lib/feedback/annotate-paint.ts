// ─── Burns the annotations into the picture. Loaded when a person saves: drawing needs none of it. ──────
import {
	ANNOTATION_COLOR,
	arrowHead,
	fontFor,
	HIDE_COLOR,
	normalizeRect,
	type Point,
	type Shape,
	stacked,
	strokeFor,
} from "./annotate.js";

/** The box in pixels of a `w` by `h` picture, grown to whole pixels: a blended edge would let through what it hides. */
function pixelBox(a: Point, b: Point, w: number, h: number) {
	const r = normalizeRect(a, b);
	const x = Math.floor(r.x * w);
	const y = Math.floor(r.y * h);
	return { x, y, w: Math.ceil((r.x + r.w) * w) - x, h: Math.ceil((r.y + r.h) * h) - y };
}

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
