// ─── @codeatlasdev/ui/canvas/layout ───────────────────────────────────────────
// Auto-layout for `FlowEditor`'s `layout` prop: the built-in layered layout (no dependency), and dagre or elk
// as the app's own optional peers, on the page or in a Worker. The library cannot name an optional peer for
// your bundler, so each call takes the import: `dagreLayout({ load: () => import("@dagrejs/dagre") })`.

import type { CanvasDoc } from "../core/types.js";
import {
	type LayoutRequest,
	type Loaders,
	type Positions,
	runLayout,
	type Sizes,
} from "./engines.js";

export type { LayoutNode, LayoutOptions } from "../core/layout.js";
export { countCrossings, layeredLayout } from "../core/layout.js";
export type { CanvasDoc, Loaders, Positions, Sizes };
export { runLayout };

/** The `layout` function of `FlowEditor`: a position per block id (top-left corner, world units). */
export type FlowLayout = (flow: CanvasDoc, sizes: Sizes) => Promise<Positions>;

export type Engine = "dagre" | "elk";

export interface EngineOptions {
	/** Space between columns. Default 160. */
	gapX?: number;
	/** Space between blocks of a column. Default 40. */
	gapY?: number;
}

const request = (
	engine: Engine,
	flow: CanvasDoc,
	sizes: Sizes,
	o: EngineOptions
): LayoutRequest => ({
	engine,
	nodes: flow.nodes.map((n) => ({
		id: n.id,
		width: sizes[n.id]?.width ?? n.width,
		height: sizes[n.id]?.height ?? n.height,
	})),
	edges: flow.edges.map((e) => ({ from: e.fromNode, to: e.toNode })),
	gapX: o.gapX ?? 160,
	gapY: o.gapY ?? 40,
});

/** dagre on the page. `load`: `() => import("@dagrejs/dagre")`. */
export function dagreLayout(o: EngineOptions & { load: () => Promise<unknown> }): FlowLayout {
	return (flow, sizes) => runLayout(request("dagre", flow, sizes, o), { dagre: o.load });
}

/** elk on the page. `load`: `() => import("elkjs/lib/elk.bundled.js")` (EPL-2.0 or GPL-3.0: your licence call, not ours). */
export function elkLayout(o: EngineOptions & { load: () => Promise<unknown> }): FlowLayout {
	return (flow, sizes) => runLayout(request("elk", flow, sizes, o), { elk: o.load });
}

interface WorkerLike {
	postMessage(message: unknown): void;
	addEventListener(type: "message", listener: (e: { data: unknown }) => void): void;
	removeEventListener(type: "message", listener: (e: { data: unknown }) => void): void;
	terminate(): void;
}

type Reply = { id: number; positions: Positions } | { id: number; error: string };

/**
 * A layout that runs in a Worker, so a big flow does not freeze the page. `create` makes the worker (started on
 * the first layout): `() => new Worker(new URL("./layout.worker.ts", import.meta.url), { type: "module" })`, where
 * that file calls `serveLayout`. `terminate()` stops it; the next layout starts a new one.
 */
export function workerLayout(
	create: () => Worker,
	engine: Engine,
	o: EngineOptions = {}
): FlowLayout & { terminate(): void } {
	let worker: WorkerLike | undefined;
	let seq = 0;
	const layout: FlowLayout = (flow, sizes) => {
		worker ??= create() as unknown as WorkerLike;
		const w = worker;
		const id = ++seq;
		return new Promise((resolve, reject) => {
			const onMessage = (e: { data: unknown }) => {
				const reply = e.data as Reply;
				if (reply.id !== id) return;
				w.removeEventListener("message", onMessage);
				if ("error" in reply) reject(new Error(reply.error));
				else resolve(reply.positions);
			};
			w.addEventListener("message", onMessage);
			w.postMessage({ id, ...request(engine, flow, sizes, o) });
		});
	};
	return Object.assign(layout, {
		terminate() {
			worker?.terminate();
			worker = undefined;
		},
	});
}

interface WorkerScope {
	postMessage(message: unknown): void;
	addEventListener(type: "message", listener: (e: { data: unknown }) => void): void;
}

/**
 * The worker half: call it once in your worker file with the imports of the engines you use,
 * `serveLayout({ dagre: () => import("@dagrejs/dagre") })`. Each request is answered with its own `id`.
 */
export function serveLayout(
	loaders: Loaders,
	scope: WorkerScope = globalThis as unknown as WorkerScope
): void {
	const reply = async (data: unknown) => {
		const { id, ...req } = data as { id: number } & LayoutRequest;
		try {
			scope.postMessage({ id, positions: await runLayout(req, loaders) } satisfies Reply);
		} catch (error) {
			scope.postMessage({
				id,
				error: error instanceof Error ? error.message : String(error),
			} satisfies Reply);
		}
	};
	scope.addEventListener("message", (e) => void reply(e.data));
}
