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
	/**
	 * Reorder the nodes of each column to cross fewer edges (barycentre sweeps; edges that skip a column count
	 * where they pass), never ending worse than the order the edges reach them in. Default true; the check
	 * is quadratic in edges, so past 400 edges the first order stays.
	 */
	crossings?: boolean;
}

/** Past this many edges the crossing search is skipped: it is pairwise. */
const CROSSING_LIMIT = 400;
const SWEEPS = 12;

/**
 * A left-to-right layered layout without a dependency: a node sits one column after its furthest
 * source, and the nodes of a column keep the order their edges reach them (a block's outputs stay
 * in the order of its handles), then reordered to cross fewer edges (`crossings`: nested spans cannot be
 * solved by the lanes of `assignLanes`, only by moving the nodes). Columns are centred on y = 0. Cycles are
 * cut where the walk meets them. For ports or a layout engine of your own use the `layout` hook with dagre or elk.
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
	for (const col of columns) col?.sort((a, b) => (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0));
	const used = edges.filter((e) => byId.has(e.from) && byId.has(e.to) && e.from !== e.to);
	const ordered =
		options.crossings === false || used.length > CROSSING_LIMIT
			? columns
			: reduceCrossings(columns, used, layer, { gapX, gapY });
	return place(ordered, gapX, gapY);
}

/** Columns left to right, each centred on y = 0, nodes top to bottom in the order given. */
function place(columns: readonly (LayoutNode[] | undefined)[], gapX: number, gapY: number) {
	const positions = new Map<string, { x: number; y: number }>();
	let x = 0;
	for (const col of columns) {
		if (!col) continue;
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

/** The anchor an edge leaves from: the right side, spread by the order of the node's outputs. */
function leaving(from: { x: number; y: number }, n: LayoutNode, k: number, deg: number) {
	return { x: from.x + n.width, y: from.y + (n.height * (k + 1)) / (deg + 1) };
}

const side = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) =>
	Math.sign((bx - ax) * (cy - ay) - (by - ay) * (cx - ax));

/**
 * Pairs of edges that cross when each is drawn straight from the right of its source (outputs spread along
 * the side in edge order) to the left-middle of its target. Edges that share an end do not count. A layout
 * measure for tests and for choosing between orders; the drawn edges are routed by `assignLanes`.
 */
export function countCrossings(
	positions: ReadonlyMap<string, { x: number; y: number }>,
	nodes: readonly LayoutNode[],
	edges: readonly { from: string; to: string }[]
): number {
	const byId = new Map(nodes.map((n) => [n.id, n]));
	const deg = new Map<string, number>();
	for (const e of edges) deg.set(e.from, (deg.get(e.from) ?? 0) + 1);
	const seen = new Map<string, number>();
	const segs: { from: string; to: string; ax: number; ay: number; bx: number; by: number }[] = [];
	for (const e of edges) {
		const a = byId.get(e.from);
		const b = byId.get(e.to);
		const pa = positions.get(e.from);
		const pb = positions.get(e.to);
		if (!a || !b || !pa || !pb) continue;
		const k = seen.get(e.from) ?? 0;
		seen.set(e.from, k + 1);
		const start = leaving(pa, a, k, deg.get(e.from) ?? 1);
		segs.push({
			from: e.from,
			to: e.to,
			ax: start.x,
			ay: start.y,
			bx: pb.x,
			by: pb.y + b.height / 2,
		});
	}
	let crossings = 0;
	for (let i = 0; i < segs.length; i++)
		for (let j = i + 1; j < segs.length; j++) {
			const p = segs[i];
			const q = segs[j];
			if (p.from === q.from || p.to === q.to) continue;
			if (
				side(p.ax, p.ay, p.bx, p.by, q.ax, q.ay) * side(p.ax, p.ay, p.bx, p.by, q.bx, q.by) < 0 &&
				side(q.ax, q.ay, q.bx, q.by, p.ax, p.ay) * side(q.ax, q.ay, q.bx, q.by, p.bx, p.by) < 0
			)
				crossings++;
		}
	return crossings;
}

/**
 * Barycentre sweeps over the columns: each node moves toward the average slot of its neighbours in the
 * column before (down) or after (up). An edge that skips columns leaves a placeholder in each, so it pulls
 * the nodes it passes. Every candidate is measured with `countCrossings` and the best order wins, the first
 * one on a tie: the result is never worse than the order it started from.
 */
function reduceCrossings(
	columns: LayoutNode[][],
	edges: readonly { from: string; to: string }[],
	layer: ReadonlyMap<string, number>,
	gaps: { gapX: number; gapY: number }
): LayoutNode[][] {
	const at = (id: string) => layer.get(id) ?? 0;
	const nodes = columns.flatMap((c) => c ?? []);
	const measure = (cols: readonly (LayoutNode[] | undefined)[]) =>
		countCrossings(place(cols, gaps.gapX, gaps.gapY), nodes, edges);
	// Slots per layer, with a placeholder where a long edge passes; links join slots of neighbouring layers.
	const slots: string[][] = columns.map((c) => (c ?? []).map((n) => n.id));
	const links: { from: string; to: string; offset: number }[][] = columns.map(() => []);
	const deg = new Map<string, number>();
	for (const e of edges) deg.set(e.from, (deg.get(e.from) ?? 0) + 1);
	const seen = new Map<string, number>();
	let virtual = 0;
	for (const e of edges) {
		const k = seen.get(e.from) ?? 0;
		seen.set(e.from, k + 1);
		const la = at(e.from);
		const lb = at(e.to);
		if (lb <= la) continue; // a cut cycle edge: it goes back, the columns do not order it
		let prev = e.from;
		for (let l = la + 1; l < lb; l++) {
			const id = `\u0000v${virtual++}`;
			slots[l].push(id);
			links[l].push({
				from: prev,
				to: id,
				offset: prev === e.from ? (k + 1) / ((deg.get(e.from) ?? 1) + 1) : 0.5,
			});
			prev = id;
		}
		links[lb].push({
			from: prev,
			to: e.to,
			offset: prev === e.from ? (k + 1) / ((deg.get(e.from) ?? 1) + 1) : 0.5,
		});
	}
	const byId = new Map(nodes.map((n) => [n.id, n]));
	const strip = (order: readonly (readonly string[])[]) =>
		order.map((ids) => ids.flatMap((id) => (byId.has(id) ? [byId.get(id) as LayoutNode] : [])));
	let best = columns;
	let bestScore = measure(columns);
	const order = slots.map((ids) => ids.slice());
	const slotOf = (l: number) => new Map(order[l].map((id, i) => [id, i]));
	const sortBy = (l: number, key: Map<string, number>) => {
		const index = slotOf(l);
		order[l] = order[l]
			.slice()
			.sort(
				(a, b) =>
					(key.get(a) ?? index.get(a) ?? 0) - (key.get(b) ?? index.get(b) ?? 0) ||
					(index.get(a) ?? 0) - (index.get(b) ?? 0)
			);
	};
	for (let sweep = 0; sweep < SWEEPS && bestScore > 0; sweep++) {
		for (let l = 1; l < order.length; l++) {
			const before = slotOf(l - 1);
			const sums = new Map<string, { sum: number; n: number }>();
			for (const k of links[l]) {
				const s = sums.get(k.to) ?? { sum: 0, n: 0 };
				s.sum += (before.get(k.from) ?? 0) + k.offset;
				s.n++;
				sums.set(k.to, s);
			}
			sortBy(l, new Map([...sums].map(([id, s]) => [id, s.sum / s.n - 0.5])));
		}
		for (let l = order.length - 2; l >= 0; l--) {
			const after = slotOf(l + 1);
			const sums = new Map<string, { sum: number; n: number }>();
			for (const k of links[l + 1]) {
				const s = sums.get(k.from) ?? { sum: 0, n: 0 };
				s.sum += after.get(k.to) ?? 0;
				s.n++;
				sums.set(k.from, s);
			}
			sortBy(l, new Map([...sums].map(([id, s]) => [id, s.sum / s.n])));
		}
		const candidate = strip(order);
		const score = measure(candidate);
		if (score < bestScore) {
			best = candidate;
			bestScore = score;
		}
	}
	return best;
}
