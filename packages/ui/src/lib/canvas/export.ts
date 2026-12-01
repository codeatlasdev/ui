import { type Measure, paletteColor, wrapLines } from "./board/shapes.js";
import { nodeBounds } from "./core/doc.js";
import { routeDoc } from "./core/geometry.js";
import type { PortDef } from "./core/ports.js";
import type { CanvasDoc, CanvasNode, Rect } from "./core/types.js";
import { EXPORT_LIGHT, type ExportTheme } from "./theme.js";

export { EXPORT_LIGHT, type ExportTheme, pageTheme } from "./theme.js";

// A document as a picture: SVG text, or a PNG made from it. The picture draws the boxes of the nodes with
// their names and the edges the canvas routes, plus whatever `renderNode` draws for the nodes it owns
// (the whiteboard items). The content of a node's own markup (a form inside a card) is not exported: a
// file has no page to lay it out in, and a foreignObject would taint the PNG in Safari.

export interface ExportOptions {
	/** Clear space around the nodes, in world units. Default 32. */
	padding?: number;
	/** Colors; default light. `exportTheme()` reads the current page. */
	theme?: ExportTheme;
	/** Paint the background color (default true); false leaves it transparent. */
	background?: boolean;
	/** The ports of a node, to place edges on them; default one input on the left and one output on the right. */
	ports?: (node: CanvasNode) => PortDef[];
	/** The name drawn on a node; default its `label`, `data.title`, `data.label`, `text`, then its id. */
	nodeLabel?: (node: CanvasNode) => string;
	/** SVG markup (world units) for a node of yours, or `undefined` to draw the default box. */
	renderNode?: (node: CanvasNode, theme: ExportTheme) => string | undefined;
	/** The region to export; default the nodes. */
	bounds?: Rect;
	/** Text width in px, to wrap names; default an estimate. */
	measure?: Measure;
	/** Accessible name of the picture. */
	title?: string;
}

const esc = (s: string) =>
	s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const f = (n: number) => +n.toFixed(2);

function nameOf(node: CanvasNode): string {
	for (const v of [node.label, node.data?.title, node.data?.label, node.text])
		if (typeof v === "string" && v) return v;
	return node.id;
}

/** The region an export covers and its size: `bounds` or the nodes, with `padding` around. */
export function exportBounds(
	doc: CanvasDoc,
	o: Pick<ExportOptions, "bounds" | "padding"> = {}
): Rect {
	const pad = o.padding ?? 32;
	const r = o.bounds ?? nodeBounds(doc.nodes) ?? { x: 0, y: 0, width: 0, height: 0 };
	return {
		x: r.x - pad,
		y: r.y - pad,
		width: Math.max(1, r.width + 2 * pad),
		height: Math.max(1, r.height + 2 * pad),
	};
}

function box(node: CanvasNode, theme: ExportTheme, o: ExportOptions): string {
	const accent = paletteColor(node.color, theme, theme.border);
	const label = (o.nodeLabel ?? nameOf)(node);
	if (node.type === "group")
		return `<rect x="${f(node.x)}" y="${f(node.y)}" width="${f(node.width)}" height="${f(node.height)}" rx="10" fill="${accent}" fill-opacity="0.08" stroke="${accent}" stroke-dasharray="6 4"/><text x="${f(node.x + 12)}" y="${f(node.y + 22)}" font-size="13" font-weight="600" fill="${theme.text}">${esc(label)}</text>`;
	const size = 14;
	const lines = wrapLines(label, node.width - 24, size, o.measure).slice(
		0,
		Math.max(1, Math.floor((node.height - 16) / (size * 1.35)))
	);
	const tspans = lines
		.map(
			(l, i) =>
				`<tspan x="${f(node.x + 12)}" dy="${i === 0 ? 0 : f(size * 1.35)}">${esc(l)}</tspan>`
		)
		.join("");
	return `<rect x="${f(node.x)}" y="${f(node.y)}" width="${f(node.width)}" height="${f(node.height)}" rx="8" fill="${theme.surface}" stroke="${accent}" stroke-width="${node.color ? 2 : 1}"/><text x="${f(node.x + 12)}" y="${f(node.y + 12 + size)}" font-size="${size}" fill="${theme.text}">${tspans}</text>`;
}

/** The document as a standalone SVG string (world units, one pixel each). */
export function exportSVG(doc: CanvasDoc, options: ExportOptions = {}): string {
	const theme = options.theme ?? EXPORT_LIGHT;
	const view = exportBounds(doc, options);
	const edges = routeDoc(doc, options.ports)
		.map((g) => {
			const color = paletteColor(g.edge.color, theme, theme.edge);
			const text = g.label
				? `<text x="${f(g.label.x)}" y="${f(g.label.y - 6)}" font-size="12" text-anchor="middle" fill="${theme.text}" stroke="${theme.background}" stroke-width="4" paint-order="stroke">${esc(String(g.edge.label))}</text>`
				: "";
			return `<g data-edge="${esc(g.id)}"><path d="${g.d}" fill="none" stroke="${color}" stroke-width="1.5" marker-end="url(#ca-arrow)"/>${text}</g>`;
		})
		.join("");
	const node = (n: CanvasNode) =>
		`<g data-node="${esc(n.id)}">${options.renderNode?.(n, theme) ?? box(n, theme, options)}</g>`;
	const groups = doc.nodes
		.filter((n) => n.type === "group")
		.map(node)
		.join("");
	const rest = doc.nodes
		.filter((n) => n.type !== "group")
		.map(node)
		.join("");
	const title = options.title ? `<title>${esc(options.title)}</title>` : "";
	const bg =
		options.background === false
			? ""
			: `<rect x="${f(view.x)}" y="${f(view.y)}" width="${f(view.width)}" height="${f(view.height)}" fill="${theme.background}"/>`;
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f(view.x)} ${f(view.y)} ${f(view.width)} ${f(view.height)}" width="${f(view.width)}" height="${f(view.height)}" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif">${title}<defs><marker id="ca-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0,1 L9,5 L0,9 z" fill="${theme.edge}"/></marker></defs>${bg}${groups}${edges}${rest}</svg>`;
}

export interface PngOptions extends ExportOptions {
	/** Pixels per world unit. Default 2 (sharp on a retina screen). */
	scale?: number;
}

/** The document as a PNG: the SVG drawn on a canvas, `scale` pixels per world unit. Browser only. */
export async function exportPNG(doc: CanvasDoc, options: PngOptions = {}): Promise<Blob> {
	const scale = options.scale ?? 2;
	const view = exportBounds(doc, options);
	const url = URL.createObjectURL(new Blob([exportSVG(doc, options)], { type: "image/svg+xml" }));
	try {
		const img = new Image();
		img.src = url;
		await img.decode();
		const canvas = document.createElement("canvas");
		canvas.width = Math.round(view.width * scale);
		canvas.height = Math.round(view.height * scale);
		const ctx = canvas.getContext("2d");
		if (!ctx) throw new Error("canvas 2d is not available");
		ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
		return await new Promise<Blob>((resolve, reject) =>
			canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("PNG encoding failed"))), "image/png")
		);
	} finally {
		URL.revokeObjectURL(url);
	}
}
