import type { Point, Rect, Side } from "./types.js";

/** Why a connection is refused. */
export type Rejection = "unknown" | "self" | "direction" | "type" | "duplicate" | "full" | "custom";

/** One end of an edge: a node and one of its ports. */
export interface Endpoint {
	node: string;
	port: string;
}

/** A connection point of a node: which side it sits on and whether edges leave or enter there. */
export interface PortDef {
	id: string;
	side: Side;
	kind: "source" | "target";
	label?: string;
	/** Colours the handle and its label: an outcome (approved, failed) read at a glance. Default: neutral. */
	tone?: "success" | "warning" | "error";
}

/** Where the `index`-th of `count` ports on `side` of `node` sits: spread evenly along the side. */
export function portAnchor(node: Rect, side: Side, index: number, count: number): Point {
	const t = (index + 1) / (count + 1);
	if (side === "left") return { x: node.x, y: node.y + node.height * t };
	if (side === "right") return { x: node.x + node.width, y: node.y + node.height * t };
	if (side === "top") return { x: node.x + node.width * t, y: node.y };
	return { x: node.x + node.width * t, y: node.y + node.height };
}

/** The anchor of port `id`; an edge without a known port leaves from the middle of `fallback`. */
export function anchorOf(
	node: Rect,
	ports: readonly PortDef[],
	id: string | undefined,
	fallback: Side
): Point {
	const port = ports.find((p) => p.id === id);
	if (!port) return portAnchor(node, fallback, 0, 1);
	const same = ports.filter((p) => p.side === port.side);
	return portAnchor(node, port.side, same.indexOf(port), same.length);
}

/** Sources before what they feed; the given order breaks ties. Nodes on a cycle follow, once each. */
export function topologicalOrder(
	ids: readonly string[],
	edges: readonly { from: string; to: string }[]
): string[] {
	const index = new Map(ids.map((id, i) => [id, i]));
	const indegree = new Map(ids.map((id) => [id, 0]));
	const next = new Map<string, string[]>();
	for (const e of edges) {
		if (!index.has(e.from) || !index.has(e.to) || e.from === e.to) continue;
		indegree.set(e.to, (indegree.get(e.to) ?? 0) + 1);
		next.set(e.from, [...(next.get(e.from) ?? []), e.to]);
	}
	const ready = ids.filter((id) => indegree.get(id) === 0);
	const order: string[] = [];
	while (ready.length) {
		ready.sort((a, b) => (index.get(a) ?? 0) - (index.get(b) ?? 0));
		const id = ready.shift() as string;
		order.push(id);
		for (const to of next.get(id) ?? []) {
			indegree.set(to, (indegree.get(to) ?? 1) - 1);
			if (indegree.get(to) === 0) ready.push(to);
		}
	}
	const done = new Set(order);
	return [...order, ...ids.filter((id) => !done.has(id))];
}
