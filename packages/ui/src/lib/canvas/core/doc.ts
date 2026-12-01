import type { CanvasDoc, CanvasEdge, CanvasNode, Rect } from "./types.js";

// The document is immutable: every operation returns a new one and shares what it did not touch,
// so a change re-renders only the nodes and edges that are new objects.

export function addNode(d: CanvasDoc, node: CanvasNode): CanvasDoc {
	return { ...d, nodes: [...d.nodes, node] };
}

export function addEdge(d: CanvasDoc, edge: CanvasEdge): CanvasDoc {
	return { ...d, edges: [...d.edges, edge] };
}

export function updateNode(d: CanvasDoc, id: string, patch: Partial<CanvasNode>): CanvasDoc {
	const i = d.nodes.findIndex((n) => n.id === id);
	if (i < 0) return d;
	const nodes = d.nodes.slice();
	nodes[i] = { ...nodes[i], ...patch, id };
	return { ...d, nodes };
}

export function moveNodes(d: CanvasDoc, ids: Iterable<string>, dx: number, dy: number): CanvasDoc {
	const set = new Set(ids);
	if (set.size === 0 || (dx === 0 && dy === 0)) return d;
	return {
		...d,
		nodes: d.nodes.map((n) => (set.has(n.id) ? { ...n, x: n.x + dx, y: n.y + dy } : n)),
	};
}

/** Removes nodes (with the edges that touch them) and edges by id. */
export function removeIds(d: CanvasDoc, ids: Iterable<string>): CanvasDoc {
	const set = new Set(ids);
	if (set.size === 0) return d;
	const nodes = d.nodes.filter((n) => !set.has(n.id));
	const edges = d.edges.filter((e) => !set.has(e.id) && !set.has(e.fromNode) && !set.has(e.toNode));
	return {
		nodes: nodes.length === d.nodes.length ? d.nodes : nodes,
		edges: edges.length === d.edges.length ? d.edges : edges,
	};
}

export function nodeBounds(nodes: readonly CanvasNode[]): Rect | undefined {
	if (nodes.length === 0) return undefined;
	let minX = Infinity;
	let minY = Infinity;
	let maxX = -Infinity;
	let maxY = -Infinity;
	for (const n of nodes) {
		minX = Math.min(minX, n.x);
		minY = Math.min(minY, n.y);
		maxX = Math.max(maxX, n.x + n.width);
		maxY = Math.max(maxY, n.y + n.height);
	}
	return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

/** `prefix` plus the smallest number not in `taken`. */
export function uniqueId(prefix: string, taken: Iterable<string>): string {
	const set = new Set(taken);
	let i = 1;
	while (set.has(`${prefix}${i}`)) i++;
	return `${prefix}${i}`;
}
