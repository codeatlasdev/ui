import { DEV } from "esm-env";
import { devWarn } from "../../utils/dev-warn.js";
import type { CanvasEdge, CanvasNode } from "./types.js";

// What every reader of a document from outside (`fromJSONCanvas`, `yCanvas`) lets through: a record that
// would throw while being painted is left out, so one bad node never takes the board down for everyone.

const finite = (v: unknown) => v === undefined || Number.isFinite(v);
const color = (v: unknown) => v === undefined || typeof v === "string";

function drop(kind: string, id: unknown): undefined {
	if (DEV)
		devWarn(
			`canvas:${String(id)}`,
			`canvas: left out the ${kind} "${String(id)}": it is malformed`
		);
	return undefined;
}

/** `n` with the geometry it lacks filled in, or `undefined` when a value in it cannot be drawn. */
export function readNode(n: Record<string, unknown>): CanvasNode | undefined {
	const data = n.data as Record<string, unknown> | null | undefined;
	const points = data?.points;
	if (
		typeof n.id !== "string" ||
		![n.x, n.y, n.width, n.height, data?.width, data?.size].every(finite) ||
		!color(n.color) ||
		(points !== undefined &&
			!(Array.isArray(points) && points.length % 2 === 0 && points.every(Number.isFinite)))
	)
		return drop("node", n.id);
	if (n.x !== undefined && n.y !== undefined && n.width !== undefined && n.height !== undefined)
		return n as unknown as CanvasNode;
	return { x: 0, y: 0, width: 250, height: 60, ...n } as unknown as CanvasNode;
}

export function readEdge(e: Record<string, unknown>): CanvasEdge | undefined {
	return typeof e.id === "string" &&
		typeof e.fromNode === "string" &&
		typeof e.toNode === "string" &&
		color(e.color)
		? (e as unknown as CanvasEdge)
		: drop("edge", e.id);
}
