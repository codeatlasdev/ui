import { devWarn } from "../../utils/dev-warn.js";
import type { Point } from "./types.js";

export interface LaneEdge {
	id: string;
	from: Point;
	to: Point;
	/** Edges with the same key enter the same target and share a lane. */
	toKey: string;
}

/** Distance an edge runs straight out of a handle before it may turn. */
const OFFSET = 12;
/** Positions tried for a lane between source and target. */
const STEPS = 13;
/** Vertical legs closer than this overlap. */
const NEAR = 6;
const CROSSING_COST = 10;
const OVERLAP_COST_PER_100PX = 6;
/** The search compares each edge with all before it; past this many edges none is searched. */
const MAX_EDGES = 1000;

/** The x of the vertical leg when nothing places it: the middle, or a stub past the source for a target that is behind. */
export function defaultLeg(from: Point, to: Point, offset = OFFSET): number {
	return to.x - from.x < 2 * offset ? from.x + offset : (from.x + to.x) / 2;
}

interface Placed {
	from: Point;
	to: Point;
	x: number;
}

const span = (a: number, b: number) => [Math.min(a, b), Math.max(a, b)] as const;
const between = (v: number, lo: number, hi: number) => v > lo && v < hi;

// The three segments of an orthogonal edge: out to the lane, along it, in to the target.
function horizontals(p: Placed) {
	return [
		{ y: p.from.y, lo: Math.min(p.from.x, p.x), hi: Math.max(p.from.x, p.x) },
		{ y: p.to.y, lo: Math.min(p.x, p.to.x), hi: Math.max(p.x, p.to.x) },
	];
}

function cost(c: Placed, placed: readonly Placed[]): number {
	const [cLo, cHi] = span(c.from.y, c.to.y);
	let total = 0;
	for (const o of placed) {
		const [oLo, oHi] = span(o.from.y, o.to.y);
		if (Math.abs(o.x - c.x) < NEAR) {
			const shared = Math.min(cHi, oHi) - Math.max(cLo, oLo);
			if (shared > 0) total += (shared / 100) * OVERLAP_COST_PER_100PX;
		}
		for (const h of horizontals(o))
			if (between(c.x, h.lo, h.hi) && between(h.y, cLo, cHi)) total += CROSSING_COST;
		for (const h of horizontals(c))
			if (between(o.x, h.lo, h.hi) && between(h.y, oLo, oHi)) total += CROSSING_COST;
	}
	return total;
}

/**
 * A lane (the x of the vertical leg) for each edge, so the legs of different edges neither overlap nor
 * cross when a free x exists. Greedy, in source-column order: each edge takes the cheapest of 13 positions
 * between its ends (10 per crossing, 6 per 100 px of shared leg), the middle winning ties; edges into the
 * same target share one lane. Nested spans cannot all be solved by lanes: that takes reordering nodes.
 * Past 1,000 edges every edge takes `defaultLeg`, with a development warning.
 */
export function assignLanes(edges: readonly LaneEdge[]): Map<string, number> {
	const lanes = new Map<string, number>();
	if (edges.length > MAX_EDGES) {
		devWarn("canvas-lanes", `assignLanes: past ${MAX_EDGES} edges no lane is searched.`);
		for (const e of edges) lanes.set(e.id, defaultLeg(e.from, e.to));
		return lanes;
	}
	const placed: Placed[] = [];
	const byTarget = new Map<string, number>();
	const ordered = [...edges].sort((a, b) => a.from.x - b.from.x || a.from.y - b.from.y);
	const order = Array.from({ length: STEPS }, (_, i) => 0.08 + (0.84 * i) / (STEPS - 1)).sort(
		(a, b) => Math.abs(a - 0.5) - Math.abs(b - 0.5)
	);
	for (const e of ordered) {
		const room = e.to.x - e.from.x;
		let x: number;
		const shared = byTarget.get(e.toKey);
		if (room < 2 * OFFSET) x = defaultLeg(e.from, e.to);
		else if (shared !== undefined && shared > e.from.x + OFFSET && shared < e.to.x - OFFSET)
			x = shared;
		else {
			x = e.from.x + room * order[0];
			let best = Infinity;
			for (const p of order) {
				const candidate = e.from.x + room * p;
				const c = cost({ from: e.from, to: e.to, x: candidate }, placed);
				if (c < best) {
					best = c;
					x = candidate;
				}
			}
		}
		if (!byTarget.has(e.toKey)) byTarget.set(e.toKey, x);
		placed.push({ from: e.from, to: e.to, x });
		lanes.set(e.id, x);
	}
	return lanes;
}

const f = (n: number) => +n.toFixed(2);

/** SVG path `d` of an edge that leaves `from`, turns at `legX`, and enters `to`, with rounded corners. */
export function orthogonalPath(from: Point, to: Point, legX: number, radius = 10): string {
	if (from.y === to.y && (legX - from.x) * (to.x - legX) >= 0)
		return `M${f(from.x)},${f(from.y)} H${f(to.x)}`;
	const sy = to.y >= from.y ? 1 : -1;
	const d1 = legX >= from.x ? 1 : -1;
	const d2 = to.x >= legX ? 1 : -1;
	const r = Math.max(
		0,
		Math.min(radius, Math.abs(legX - from.x), Math.abs(to.y - from.y) / 2, Math.abs(to.x - legX))
	);
	if (r === 0) return `M${f(from.x)},${f(from.y)} H${f(legX)} V${f(to.y)} H${f(to.x)}`;
	return [
		`M${f(from.x)},${f(from.y)}`,
		`H${f(legX - d1 * r)}`,
		`Q${f(legX)},${f(from.y)} ${f(legX)},${f(from.y + sy * r)}`,
		`V${f(to.y - sy * r)}`,
		`Q${f(legX)},${f(to.y)} ${f(legX + d2 * r)},${f(to.y)}`,
		`H${f(to.x)}`,
	].join(" ");
}
