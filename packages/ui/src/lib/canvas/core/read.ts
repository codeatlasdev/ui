import { DEV } from "esm-env";
import { devWarn } from "../../utils/dev-warn.js";
import type { CanvasEdge, CanvasNode } from "./types.js";

// What every reader of a document from outside (`fromJSONCanvas`, `yCanvas`) does to a record that would
// throw while being painted: it mends it, and leaves out only one that nothing can refer to.

function drop(kind: string, id: unknown): undefined {
	if (DEV)
		devWarn(
			`canvas:${String(id)}`,
			`canvas: left out the ${kind} "${String(id)}": it is malformed`
		);
	return undefined;
}

/** A colour that is not text is no colour. */
const plain = (r: Record<string, unknown>) => {
	if (typeof r.color !== "string") delete r.color;
	return r;
};

const GEOMETRY = Object.entries({ x: 0, y: 0, width: 250, height: 60 });

/** `n`, changed in place, with its bad colour gone and the default for geometry that is not a number. */
export function readNode(n: Record<string, unknown>): CanvasNode | undefined {
	if (typeof n.id !== "string") return drop("node", n.id);
	for (const [key, value] of GEOMETRY) if (!Number.isFinite(n[key])) n[key] = value;
	return plain(n) as unknown as CanvasNode;
}

export function readEdge(e: Record<string, unknown>): CanvasEdge | undefined {
	return typeof e.id === "string" && typeof e.fromNode === "string" && typeof e.toNode === "string"
		? (plain(e) as unknown as CanvasEdge)
		: drop("edge", e.id);
}
