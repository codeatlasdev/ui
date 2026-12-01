import { anchorOf, type PortDef } from "./ports.js";
import { assignLanes, defaultLeg, type LaneEdge, orthogonalPath } from "./route.js";
import type { CanvasDoc, CanvasEdge, CanvasNode, Point, Side } from "./types.js";

/** Lanes are searched pairwise: past this many edges legs stay in the middle, so a drag stays inside a frame. */
export const LANE_LIMIT = 300;

export interface EdgeEnds {
	from: Point;
	to: Point;
	fromSide: Side;
	toSide: Side;
}

export interface EdgeGeometry {
	id: string;
	edge: CanvasEdge;
	/** SVG path data in world units. */
	d: string;
	/** Where the label sits (the middle of the leg). */
	label?: Point;
}

/** Where an edge leaves and enters: the anchors of its two ports, `undefined` when a node is missing. */
export function edgeEnds(
	e: CanvasEdge,
	byId: ReadonlyMap<string, CanvasNode>,
	ports: (node: CanvasNode) => PortDef[]
): EdgeEnds | undefined {
	const a = byId.get(e.fromNode);
	const b = byId.get(e.toNode);
	if (!a || !b) return undefined;
	const fromSide = e.fromSide ?? "right";
	const toSide = e.toSide ?? "left";
	return {
		from: anchorOf(a, ports(a), e.fromPort, fromSide),
		to: anchorOf(b, ports(b), e.toPort, toSide),
		fromSide,
		toSide,
	};
}

/** The lane edges for `assignLanes`: undefined past `LANE_LIMIT` edges. */
export function laneEdges(
	edges: readonly CanvasEdge[],
	ends: (e: CanvasEdge) => EdgeEnds | undefined
): LaneEdge[] | undefined {
	if (edges.length > LANE_LIMIT) return undefined;
	const list: LaneEdge[] = [];
	for (const e of edges) {
		const at = ends(e);
		if (at)
			list.push({ id: e.id, from: at.from, to: at.to, toKey: `${e.toNode}:${e.toPort ?? ""}` });
	}
	return list;
}

/** The path of one edge: orthogonal with a leg on `lane` (the middle when none), square when a side is vertical. */
export function edgeGeometry(
	e: CanvasEdge,
	ends: EdgeEnds,
	lane: number | undefined
): EdgeGeometry {
	const { from, to } = ends;
	const vertical = (s: Side) => s === "top" || s === "bottom";
	if (vertical(ends.fromSide) || vertical(ends.toSide)) {
		const midY = (from.y + to.y) / 2;
		return {
			id: e.id,
			edge: e,
			d: `M${from.x},${from.y} V${midY} H${to.x} V${to.y}`,
			label: e.label ? { x: (from.x + to.x) / 2, y: midY } : undefined,
		};
	}
	const leg = lane ?? defaultLeg(from, to);
	return {
		id: e.id,
		edge: e,
		d: orthogonalPath(from, to, leg),
		label: e.label ? { x: leg, y: (from.y + to.y) / 2 } : undefined,
	};
}

/** Every edge of a document routed the way the canvas draws it, for export and tools without a canvas. */
export function routeDoc(
	doc: CanvasDoc,
	ports: (node: CanvasNode) => PortDef[] = () => [
		{ id: "out", side: "right", kind: "source" },
		{ id: "in", side: "left", kind: "target" },
	]
): EdgeGeometry[] {
	const byId = new Map(doc.nodes.map((n) => [n.id, n]));
	const ends = (e: CanvasEdge) => edgeEnds(e, byId, ports);
	const input = laneEdges(doc.edges, ends);
	const lanes = input ? assignLanes(input) : new Map<string, number>();
	const out: EdgeGeometry[] = [];
	for (const e of doc.edges) {
		const at = ends(e);
		if (at) out.push(edgeGeometry(e, at, lanes.get(e.id)));
	}
	return out;
}
