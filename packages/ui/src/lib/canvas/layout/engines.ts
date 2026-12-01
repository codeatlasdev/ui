export type Positions = Record<string, { x: number; y: number }>;
export type Sizes = Record<string, { width: number; height: number }>;

/** What crosses to a worker: plain data. */
export interface LayoutRequest {
	engine: "dagre" | "elk";
	nodes: { id: string; width: number; height: number }[];
	edges: { from: string; to: string }[];
	gapX: number;
	gapY: number;
}

/** The app's own imports of the engines: `{ dagre: () => import("@dagrejs/dagre") }`. */
export interface Loaders {
	dagre?: () => Promise<unknown>;
	elk?: () => Promise<unknown>;
}

interface DagreGraph {
	setGraph(g: Record<string, unknown>): void;
	setDefaultEdgeLabel(f: () => object): void;
	setNode(id: string, label: object): void;
	setEdge(from: string, to: string): void;
	node(id: string): { x: number; y: number };
}
interface DagreModule {
	graphlib: { Graph: new () => DagreGraph };
	layout(g: DagreGraph): void;
}
interface ElkNode {
	id: string;
	x?: number;
	y?: number;
	width?: number;
	height?: number;
	children?: ElkNode[];
	edges?: { id: string; sources: string[]; targets: string[] }[];
	layoutOptions?: Record<string, string>;
}
type ElkCtor = new () => { layout(g: ElkNode): Promise<ElkNode> };

const PACKAGES = { dagre: "@dagrejs/dagre", elk: "elkjs" } as const;

async function load<T>(engine: "dagre" | "elk", loaders: Loaders): Promise<T> {
	const load = loaders[engine];
	try {
		if (!load) throw new Error(`no loader for "${engine}"`);
		const mod = (await load()) as { default?: unknown };
		return (mod.default ?? mod) as T;
	} catch (cause) {
		throw new Error(
			`[ca-ui] the "${engine}" layout needs the optional peer "${PACKAGES[engine]}": install it and pass its import, for example { load: () => import("${engine === "elk" ? "elkjs/lib/elk.bundled.js" : PACKAGES[engine]}") }.`,
			{ cause }
		);
	}
}

/** Edges whose two ends are blocks of the request, each pair once, never a self loop. */
function usable(req: LayoutRequest) {
	const ids = new Set(req.nodes.map((n) => n.id));
	const seen = new Set<string>();
	return req.edges.filter((e) => {
		const key = `${e.from}\u0000${e.to}`;
		if (!ids.has(e.from) || !ids.has(e.to) || e.from === e.to || seen.has(key)) return false;
		seen.add(key);
		return true;
	});
}

/** Runs the engine the request names and returns the top-left corner of every block. */
export async function runLayout(req: LayoutRequest, loaders: Loaders): Promise<Positions> {
	const edges = usable(req);
	const out: Positions = {};
	if (req.engine === "dagre") {
		const dagre = await load<DagreModule>("dagre", loaders);
		const g = new dagre.graphlib.Graph();
		g.setGraph({ rankdir: "LR", nodesep: req.gapY, ranksep: req.gapX, marginx: 0, marginy: 0 });
		g.setDefaultEdgeLabel(() => ({}));
		for (const n of req.nodes) g.setNode(n.id, { width: n.width, height: n.height });
		for (const e of edges) g.setEdge(e.from, e.to);
		dagre.layout(g);
		// dagre gives the centre of each block.
		for (const n of req.nodes) {
			const c = g.node(n.id);
			out[n.id] = { x: c.x - n.width / 2, y: c.y - n.height / 2 };
		}
		return out;
	}
	if (req.engine === "elk") {
		const Elk = await load<ElkCtor>("elk", loaders);
		const laid = await new Elk().layout({
			id: "root",
			layoutOptions: {
				"elk.algorithm": "layered",
				"elk.direction": "RIGHT",
				"elk.padding": "[top=0,left=0,bottom=0,right=0]",
				"elk.spacing.nodeNode": String(req.gapY),
				"elk.layered.spacing.nodeNodeBetweenLayers": String(req.gapX),
				// The order the blocks and edges are given in breaks ties: a block's outputs keep their order.
				"elk.layered.considerModelOrder.strategy": "NODES_AND_EDGES",
			},
			children: req.nodes.map((n) => ({ id: n.id, width: n.width, height: n.height })),
			edges: edges.map((e, i) => ({ id: `e${i}`, sources: [e.from], targets: [e.to] })),
		});
		for (const n of laid.children ?? []) out[n.id] = { x: n.x ?? 0, y: n.y ?? 0 };
		return out;
	}
	throw new Error(`[ca-ui] unknown layout engine "${req.engine}"`);
}
