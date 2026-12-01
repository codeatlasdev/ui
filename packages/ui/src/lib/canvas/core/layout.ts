export interface LayoutNode {
	id: string;
	width: number;
	height: number;
}
export interface LayoutOptions {
	/** Space between columns. Default 160. */
	gapX?: number;
	/** Space between nodes of a column. Default 40. */
	gapY?: number;
}

/**
 * A left-to-right layered layout without a dependency: a node sits one column after its furthest
 * source, and the nodes of a column keep the order their edges reach them (a block's outputs stay
 * in the order of its handles). Columns are centred on y = 0. Cycles are cut where the walk meets them.
 * For crossing minimisation or ports use the `layout` hook with dagre or elk.
 */
export function layeredLayout(
	nodes: readonly LayoutNode[],
	edges: readonly { from: string; to: string }[],
	options: LayoutOptions = {}
): Map<string, { x: number; y: number }> {
	const { gapX = 160, gapY = 40 } = options;
	const byId = new Map(nodes.map((n) => [n.id, n]));
	const out = new Map<string, string[]>();
	for (const e of edges) {
		if (!byId.has(e.from) || !byId.has(e.to) || e.from === e.to) continue;
		out.set(e.from, [...(out.get(e.from) ?? []), e.to]);
	}

	// Depth-first walk: finish order gives a topological order once back edges are skipped.
	const state = new Map<string, 1 | 2>();
	const finished: string[] = [];
	const forward = new Map<string, string[]>();
	const walk = (id: string) => {
		state.set(id, 1);
		for (const to of out.get(id) ?? []) {
			if (state.get(to) === 1) continue;
			forward.set(id, [...(forward.get(id) ?? []), to]);
			if (!state.has(to)) walk(to);
		}
		state.set(id, 2);
		finished.push(id);
	};
	const hasIncoming = new Set([...out.values()].flat());
	for (const n of nodes) if (!hasIncoming.has(n.id) && !state.has(n.id)) walk(n.id);
	for (const n of nodes) if (!state.has(n.id)) walk(n.id);

	const layer = new Map<string, number>(nodes.map((n) => [n.id, 0]));
	for (const id of finished.reverse())
		for (const to of forward.get(id) ?? [])
			layer.set(to, Math.max(layer.get(to) ?? 0, (layer.get(id) ?? 0) + 1));

	// Order inside a column: first reached, walking from the sources along each node's edges in order.
	const rank = new Map<string, number>();
	const reach = (start: string) => {
		const queue = [start];
		for (let i = 0; i < queue.length; i++) {
			if (rank.has(queue[i])) continue;
			rank.set(queue[i], rank.size);
			for (const to of out.get(queue[i]) ?? []) if (!rank.has(to)) queue.push(to);
		}
	};
	for (const n of nodes) if (!hasIncoming.has(n.id)) reach(n.id);
	for (const n of nodes) reach(n.id);

	const columns: LayoutNode[][] = [];
	for (const n of nodes) {
		const at = layer.get(n.id) ?? 0;
		columns[at] ??= [];
		columns[at].push(n);
	}
	const positions = new Map<string, { x: number; y: number }>();
	let x = 0;
	for (const col of columns) {
		if (!col) continue;
		col.sort((a, b) => (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0));
		const total = col.reduce((sum, n) => sum + n.height, 0) + gapY * (col.length - 1);
		let y = -total / 2;
		for (const n of col) {
			positions.set(n.id, { x, y });
			y += n.height + gapY;
		}
		x += Math.max(...col.map((n) => n.width)) + gapX;
	}
	return positions;
}
