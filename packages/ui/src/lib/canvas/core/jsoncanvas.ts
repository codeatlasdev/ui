import type { CanvasDoc, CanvasEdge, CanvasNode } from "./types.js";

// JSON Canvas 1.0 (jsoncanvas.org/spec/1.0): nodes are text, file, link or group with integer
// geometry. Our nodes have richer types (`message`, `decision`…): they are written as `text` with the
// real type in `caType` and read back from it. Every other field travels untouched.

const SPEC_TYPES = new Set(["text", "file", "link", "group"]);

// The spec leaves preset colors "1" to "6" to the app: red, orange, yellow, green, cyan, purple.
const PRESETS: Record<string, string> = {
	"1": "var(--ca-semantic-error)",
	"2": "var(--ca-semantic-warning)",
	"3": "var(--ca-brand-main)",
	"4": "var(--ca-semantic-success)",
	"5": "var(--ca-semantic-info)",
	"6": "var(--ca-semantic-secondary)",
};

/** A node or edge color as a CSS value: a preset becomes a theme token, a hex color stays. */
export function canvasColor(color: string | undefined): string | undefined {
	return color === undefined ? undefined : (PRESETS[color] ?? color);
}

export function toJSONCanvas(doc: CanvasDoc): Record<string, unknown> {
	return {
		nodes: doc.nodes.map(({ type, ...rest }) => {
			const spec = type !== undefined && SPEC_TYPES.has(type);
			return {
				...rest,
				type: spec ? type : "text",
				...(type !== undefined && !spec ? { caType: type } : {}),
				x: Math.round(rest.x),
				y: Math.round(rest.y),
				width: Math.round(rest.width),
				height: Math.round(rest.height),
			};
		}),
		edges: doc.edges.map((e) => ({ ...e })),
	};
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const num = (v: unknown, fallback: number) =>
	typeof v === "number" && Number.isFinite(v) ? v : fallback;

/** Reads a JSON Canvas document (or our superset); anything malformed is skipped, never thrown. */
export function fromJSONCanvas(json: unknown): CanvasDoc {
	const nodes: CanvasNode[] = [];
	const edges: CanvasEdge[] = [];
	if (!isRecord(json)) return { nodes, edges };
	if (Array.isArray(json.nodes))
		for (const n of json.nodes) {
			if (!isRecord(n) || typeof n.id !== "string") continue;
			const { caType, type, ...rest } = n;
			const real =
				typeof caType === "string" ? caType : typeof type === "string" ? type : undefined;
			nodes.push({
				...rest,
				id: n.id,
				...(real !== undefined ? { type: real } : {}),
				x: num(n.x, 0),
				y: num(n.y, 0),
				width: num(n.width, 250),
				height: num(n.height, 60),
			});
		}
	if (Array.isArray(json.edges))
		for (const e of json.edges) {
			if (!isRecord(e) || typeof e.id !== "string") continue;
			if (typeof e.fromNode !== "string" || typeof e.toNode !== "string") continue;
			edges.push({ ...e, id: e.id, fromNode: e.fromNode, toNode: e.toNode });
		}
	return { nodes, edges };
}
