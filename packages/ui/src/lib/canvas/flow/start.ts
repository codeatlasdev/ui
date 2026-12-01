import { nodeBounds } from "../core/doc.js";
import type { CanvasDoc, Rect } from "../core/types.js";

/**
 * Where a flow opens: its first block and the next `count` (default 3) reached along the edges, in
 * edge order. Showing "everything" turns 100 blocks into dots; the start is what a person reads first.
 */
export function flowStart(flow: CanvasDoc, count = 3): Rect | undefined {
	if (flow.nodes.length === 0) return undefined;
	const hasIncoming = new Set(flow.edges.map((e) => e.toNode));
	const first = flow.nodes.find((n) => !hasIncoming.has(n.id)) ?? flow.nodes[0];
	const byId = new Map(flow.nodes.map((n) => [n.id, n]));
	const seen = new Set([first.id]);
	const queue = [first.id];
	for (let i = 0; i < queue.length && seen.size < count + 1; i++) {
		for (const e of flow.edges) {
			if (e.fromNode !== queue[i] || seen.has(e.toNode) || !byId.has(e.toNode)) continue;
			seen.add(e.toNode);
			queue.push(e.toNode);
			if (seen.size >= count + 1) break;
		}
	}
	return nodeBounds(
		[...seen].map((id) => byId.get(id) as NonNullable<ReturnType<typeof byId.get>>)
	);
}

/** `at`, moved down and right by `step` while it would cover another rect, so a new block never lands on one. */
export function placeFree(
	at: { x: number; y: number },
	size: { width: number; height: number },
	taken: readonly Rect[],
	step = 24
): { x: number; y: number } {
	let p = at;
	for (let i = 0; i < 50; i++) {
		const hit = taken.some(
			(r) =>
				p.x < r.x + r.width &&
				p.x + size.width > r.x &&
				p.y < r.y + r.height &&
				p.y + size.height > r.y
		);
		if (!hit) break;
		p = { x: p.x + step, y: p.y + step };
	}
	return p;
}
