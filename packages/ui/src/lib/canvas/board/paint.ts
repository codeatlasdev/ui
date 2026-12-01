import type { Camera, CanvasNode, Size } from "../core/types.js";
import { boardOps, type Op, type Palette } from "./shapes.js";

// The Canvas2D painter: executes the operations of `boardOps`. One <canvas>, so thousands of shapes cost
// one element, not thousands of DOM nodes; the price is immediate mode (all re-issued per frame) and no
// accessibility tree, which is why the canvas renders a selected or focused item as DOM.

/** Draws the operations in the current transform (world units). */
export function paintOps(
	ctx: CanvasRenderingContext2D,
	ops: readonly Op[],
	font = "sans-serif"
): void {
	for (const o of ops) {
		ctx.save();
		if (o.op === "text") {
			ctx.font = `${o.weight ?? 400} ${o.size}px ${font}`;
			ctx.fillStyle = o.color;
			ctx.textAlign = o.align === "middle" ? "center" : "left";
			ctx.textBaseline = "alphabetic";
			for (const [i, line] of o.lines.entries()) ctx.fillText(line, o.x, o.y + i * o.lineHeight);
		} else if (o.op === "path") {
			ctx.lineCap = "round";
			ctx.lineJoin = "round";
			ctx.lineWidth = o.strokeWidth;
			ctx.strokeStyle = o.stroke;
			const path = new Path2D(o.d);
			if (o.fill) {
				ctx.fillStyle = o.fill;
				ctx.fill(path);
			}
			ctx.stroke(path);
		} else {
			ctx.beginPath();
			if (o.op === "rect") ctx.roundRect(o.x, o.y, o.width, o.height, o.radius);
			else ctx.ellipse(o.cx, o.cy, o.rx, o.ry, 0, 0, Math.PI * 2);
			if (o.fill) {
				ctx.globalAlpha = o.fillOpacity ?? 1;
				ctx.fillStyle = o.fill;
				ctx.fill();
				ctx.globalAlpha = 1;
			}
			if (o.stroke) {
				ctx.lineWidth = o.strokeWidth ?? 1;
				ctx.strokeStyle = o.stroke;
				ctx.stroke();
			}
		}
		ctx.restore();
	}
}

export interface PaintOptions {
	camera: Camera;
	/** The viewport in CSS pixels. */
	size: Size;
	/** Device pixel ratio of the backing store. */
	dpr: number;
	palette: Palette;
	/** CSS font family for text; default sans-serif. */
	font?: string;
}

/** Clears the canvas and draws `nodes` through the camera. Nodes of other types draw nothing. */
export function paintBoard(
	ctx: CanvasRenderingContext2D,
	nodes: Iterable<CanvasNode>,
	o: PaintOptions
): void {
	const { camera: c, dpr } = o;
	ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
	ctx.clearRect(0, 0, o.size.width, o.size.height);
	ctx.setTransform(dpr * c.z, 0, 0, dpr * c.z, dpr * c.x, dpr * c.y);
	const font = o.font ?? "sans-serif";
	const measure = (text: string, size: number) => {
		ctx.save();
		ctx.font = `${size}px ${font}`;
		const w = ctx.measureText(text).width;
		ctx.restore();
		return w;
	};
	for (const n of nodes) paintOps(ctx, boardOps(n, o.palette, measure), font);
}
