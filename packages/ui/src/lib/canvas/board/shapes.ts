import type { CanvasNode, Point } from "../core/types.js";

// The drawing of a whiteboard item as data. One function turns a node into a list of drawing operations
// in world units; the Canvas2D layer paints them, the export writes them as SVG, and the DOM card of a
// selected item draws the same SVG, so an item looks the same in all three.

export type BoardType = "sticky" | "rect" | "ellipse" | "text" | "pen";
export const BOARD_TYPES: ReadonlySet<string> = new Set<BoardType>([
	"sticky",
	"rect",
	"ellipse",
	"text",
	"pen",
]);

/** Plain colors (`#rrggbb`): a canvas and a file cannot read `var(--ca-brand-main)`. */
export interface Palette {
	/** Text on the page. */
	text: string;
	/** What a rect, ellipse and text box are filled with. */
	surface: string;
	/** Outlines and the default pen. */
	border: string;
	/** The preset colors `"1"` to `"6"` of a node's `color` (red, orange, yellow, green, cyan, purple). */
	presets: readonly [string, string, string, string, string, string];
}

export const LIGHT: Palette = {
	text: "#1c1917",
	surface: "#ffffff",
	border: "#57534e",
	presets: ["#dc2626", "#ea580c", "#f5c542", "#16a34a", "#0891b2", "#7c3aed"],
};

export const DARK: Palette = {
	text: "#f5f5f4",
	surface: "#292524",
	border: "#a8a29e",
	presets: ["#f87171", "#fb923c", "#facc15", "#4ade80", "#22d3ee", "#a78bfa"],
};

export type Op =
	| {
			op: "rect";
			x: number;
			y: number;
			width: number;
			height: number;
			radius: number;
			fill?: string;
			fillOpacity?: number;
			stroke?: string;
			strokeWidth?: number;
	  }
	| {
			op: "ellipse";
			cx: number;
			cy: number;
			rx: number;
			ry: number;
			fill?: string;
			fillOpacity?: number;
			stroke?: string;
			strokeWidth?: number;
	  }
	| { op: "path"; d: string; stroke: string; strokeWidth: number; fill?: string }
	| {
			op: "text";
			x: number;
			y: number;
			lines: string[];
			size: number;
			lineHeight: number;
			color: string;
			align: "start" | "middle";
			weight?: number;
	  };

export type Measure = (text: string, size: number) => number;

/** Average glyph width of a sans face: a layout estimate for places without a canvas to measure with. */
export const estimateWidth: Measure = (text, size) => text.length * size * 0.56;

/** `text` broken into lines no wider than `maxWidth` (a single longer word stays whole); newlines are kept. */
export function wrapLines(
	text: string,
	maxWidth: number,
	size: number,
	measure: Measure = estimateWidth
): string[] {
	const lines: string[] = [];
	for (const paragraph of text.split("\n")) {
		let line = "";
		for (const word of paragraph.split(/\s+/).filter(Boolean)) {
			const next = line ? `${line} ${word}` : word;
			if (line && measure(next, size) > maxWidth) {
				lines.push(line);
				line = word;
			} else line = next;
		}
		if (line || paragraph === "") lines.push(line);
	}
	while (lines.length && lines[lines.length - 1] === "") lines.pop();
	return lines;
}

function hexRgb(hex: string): [number, number, number] | undefined {
	const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
	if (!m) return undefined;
	const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
	return [0, 2, 4].map((i) => Number.parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

/** Black or white, whichever reads better on `hex` (WCAG relative luminance). */
export function readableOn(hex: string): string {
	const rgb = hexRgb(hex);
	if (!rgb) return "#000000";
	const [r, g, b] = rgb.map((v) => {
		const s = v / 255;
		return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
	});
	const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
	// Contrast with white is 1.05 / (lum + 0.05); with black (lum + 0.05) / 0.05.
	return 1.05 / (lum + 0.05) >= (lum + 0.05) / 0.05 ? "#ffffff" : "#000000";
}

/** A node color as a plain color: a preset `"1"`-`"6"` from the palette, a hex color as is, else `fallback`. */
export function paletteColor(color: string | undefined, p: Palette, fallback: string): string {
	if (color === undefined) return fallback;
	const preset = /^[1-6]$/.test(color) ? p.presets[Number(color) - 1] : undefined;
	return preset ?? (hexRgb(color) ? color : fallback);
}

const PAD = 12;
export const STICKY_SIZE = 160;

const f = (n: number) => +n.toFixed(2);

/** A smooth path through `points` (flat x, y pairs): quadratic curves through the midpoints. */
export function smoothPath(points: readonly number[]): string {
	const n = Math.floor(points.length / 2);
	if (n === 0) return "";
	const [x0, y0] = [points[0], points[1]];
	if (n === 1) return `M${f(x0)},${f(y0)} h0.01`;
	let d = `M${f(x0)},${f(y0)}`;
	for (let i = 1; i < n - 1; i++) {
		const [x, y] = [points[2 * i], points[2 * i + 1]];
		const [nx, ny] = [points[2 * i + 2], points[2 * i + 3]];
		d += ` Q${f(x)},${f(y)} ${f((x + nx) / 2)},${f((y + ny) / 2)}`;
	}
	return `${d} L${f(points[2 * n - 2])},${f(points[2 * n - 1])}`;
}

/** Drops points closer than `min` to the one before, keeping the last: a pen stroke of a few hundred pointer events becomes dozens. */
export function simplifyStroke(points: readonly Point[], min = 2): Point[] {
	const out: Point[] = [];
	for (const p of points) {
		const last = out[out.length - 1];
		if (!last || Math.hypot(p.x - last.x, p.y - last.y) >= min) out.push(p);
	}
	const end = points[points.length - 1];
	if (end && out[out.length - 1] !== end) {
		if (
			out.length > 1 &&
			Math.hypot(end.x - out[out.length - 1].x, end.y - out[out.length - 1].y) < min
		)
			out[out.length - 1] = end;
		else out.push(end);
	}
	return out;
}

/** The node of a pen stroke through world `points`: its box is the stroke's bounds, its points are stored relative to it. */
export function penNode(
	id: string,
	points: readonly Point[],
	o: { width?: number; color?: string } = {}
): CanvasNode {
	const width = o.width ?? 3;
	const xs = points.map((p) => p.x);
	const ys = points.map((p) => p.y);
	// Whole units: the box of a stroke is not worth a fraction, and a document with `x: 97.0625` is noise in a diff.
	const x = Math.floor(Math.min(...xs) - width);
	const y = Math.floor(Math.min(...ys) - width);
	return {
		id,
		type: "pen",
		x,
		y,
		width: Math.ceil(Math.max(...xs) + width) - x,
		height: Math.ceil(Math.max(...ys) + width) - y,
		...(o.color ? { color: o.color } : {}),
		data: { points: points.flatMap((p) => [f(p.x - x), f(p.y - y)]), width },
	};
}

function textOf(node: CanvasNode): string {
	const t = node.data?.text;
	return typeof t === "string" ? t : "";
}

/** The drawing of a board item, in world units, top layer last. Nodes of other types draw nothing. */
export function boardOps(node: CanvasNode, p: Palette, measure: Measure = estimateWidth): Op[] {
	const { x, y, width, height } = node;
	switch (node.type) {
		case "sticky": {
			const fill = paletteColor(node.color, p, p.presets[2]);
			const color = readableOn(fill);
			const size = 16;
			return [
				{ op: "rect", x, y, width, height, radius: 6, fill },
				{
					op: "text",
					x: x + PAD,
					y: y + PAD + size,
					lines: wrapLines(textOf(node), width - 2 * PAD, size, measure),
					size,
					lineHeight: size * 1.35,
					color,
					align: "start",
				},
			];
		}
		case "rect":
		case "ellipse": {
			const stroke = paletteColor(node.color, p, p.border);
			const tint = node.color === undefined ? undefined : 0.14;
			const shape: Op =
				node.type === "rect"
					? {
							op: "rect",
							x,
							y,
							width,
							height,
							radius: 8,
							fill: tint ? stroke : p.surface,
							fillOpacity: tint,
							stroke,
							strokeWidth: 2,
						}
					: {
							op: "ellipse",
							cx: x + width / 2,
							cy: y + height / 2,
							rx: width / 2,
							ry: height / 2,
							fill: tint ? stroke : p.surface,
							fillOpacity: tint,
							stroke,
							strokeWidth: 2,
						};
			const text = textOf(node);
			if (!text) return [shape];
			const size = 16;
			const lines = wrapLines(text, width - 2 * PAD, size, measure);
			const lineHeight = size * 1.35;
			return [
				shape,
				{
					op: "text",
					x: x + width / 2,
					y: y + height / 2 - (lines.length * lineHeight) / 2 + size,
					lines,
					size,
					lineHeight,
					color: p.text,
					align: "middle",
				},
			];
		}
		case "text": {
			const size = typeof node.data?.size === "number" ? node.data.size : 20;
			return [
				{
					op: "text",
					x,
					y: y + size,
					lines: wrapLines(textOf(node), width, size, measure),
					size,
					lineHeight: size * 1.3,
					color: paletteColor(node.color, p, p.text),
					align: "start",
				},
			];
		}
		case "pen": {
			const pts = node.data?.points;
			if (!Array.isArray(pts)) return [];
			const moved = (pts as number[]).map((v, i) => v + (i % 2 === 0 ? x : y));
			const w = typeof node.data?.width === "number" ? node.data.width : 3;
			return [
				{
					op: "path",
					d: smoothPath(moved),
					stroke: paletteColor(node.color, p, p.text),
					strokeWidth: w,
				},
			];
		}
		default:
			return [];
	}
}

const esc = (s: string) =>
	s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The operations as SVG markup in world units: what the export writes and a selected item shows. */
export function opsToSvg(ops: readonly Op[]): string {
	return ops
		.map((o) => {
			if (o.op === "rect")
				return `<rect x="${f(o.x)}" y="${f(o.y)}" width="${f(o.width)}" height="${f(o.height)}" rx="${o.radius}" fill="${o.fill ?? "none"}"${o.fillOpacity === undefined ? "" : ` fill-opacity="${o.fillOpacity}"`}${o.stroke ? ` stroke="${o.stroke}" stroke-width="${o.strokeWidth ?? 1}"` : ""}/>`;
			if (o.op === "ellipse")
				return `<ellipse cx="${f(o.cx)}" cy="${f(o.cy)}" rx="${f(o.rx)}" ry="${f(o.ry)}" fill="${o.fill ?? "none"}"${o.fillOpacity === undefined ? "" : ` fill-opacity="${o.fillOpacity}"`}${o.stroke ? ` stroke="${o.stroke}" stroke-width="${o.strokeWidth ?? 1}"` : ""}/>`;
			if (o.op === "path")
				return `<path d="${o.d}" fill="${o.fill ?? "none"}" stroke="${o.stroke}" stroke-width="${o.strokeWidth}" stroke-linecap="round" stroke-linejoin="round"/>`;
			const tspans = o.lines
				.map(
					(l, i) => `<tspan x="${f(o.x)}" dy="${i === 0 ? 0 : f(o.lineHeight)}">${esc(l)}</tspan>`
				)
				.join("");
			return `<text x="${f(o.x)}" y="${f(o.y)}" font-size="${o.size}" fill="${o.color}" text-anchor="${o.align}"${o.weight ? ` font-weight="${o.weight}"` : ""}>${tspans}</text>`;
		})
		.join("");
}
