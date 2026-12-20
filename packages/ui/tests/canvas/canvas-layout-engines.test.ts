import { describe, expect, it } from "bun:test";
import { countCrossings } from "../../src/lib/canvas/core/layout.js";
import type { CanvasDoc } from "../../src/lib/canvas/core/types.js";
import {
	dagreLayout,
	elkLayout,
	type FlowLayout,
	serveLayout,
	workerLayout,
} from "../../src/lib/canvas/layout/index.js";

// #801: the layout engines are the app's optional peers (dagre, elk): the real packages run here, through the
// same entry points an app uses, in this process and through the worker protocol.

const load = {
	dagre: () => import("@dagrejs/dagre"),
	elk: () => import("elkjs/lib/elk.bundled.js"),
};

function chain(n: number): CanvasDoc {
	return {
		nodes: Array.from({ length: n }, (_, i) => ({
			id: `n${i}`,
			x: 0,
			y: 0,
			width: 240,
			height: 80,
		})),
		edges: Array.from({ length: n - 1 }, (_, i) => ({
			id: `e${i}`,
			fromNode: `n${i}`,
			toNode: `n${i + 1}`,
		})),
	};
}
const sizesOf = (d: CanvasDoc) =>
	Object.fromEntries(d.nodes.map((n) => [n.id, { width: n.width, height: n.height }]));

/** A decision with two branches that rejoin, plus a side chain. */
const diamond: CanvasDoc = {
	nodes: ["t", "d", "yes", "no", "end", "x", "y"].map((id) => ({
		id,
		x: 0,
		y: 0,
		width: 240,
		height: 80,
	})),
	edges: [
		["t", "d"],
		["d", "yes"],
		["d", "no"],
		["yes", "end"],
		["no", "end"],
		["t", "x"],
		["x", "y"],
	].map(([a, b], i) => ({ id: `e${i}`, fromNode: a, toNode: b })),
};

const engines: [string, () => FlowLayout][] = [
	["dagre", () => dagreLayout({ load: load.dagre })],
	["elk", () => elkLayout({ load: load.elk })],
];

for (const [name, make] of engines) {
	describe(`${name}Layout`, () => {
		it("places a left-to-right flow: each block right of what feeds it, none overlapping", async () => {
			const pos = await make()(diamond, sizesOf(diamond));
			expect(Object.keys(pos).sort()).toEqual(diamond.nodes.map((n) => n.id).sort());
			for (const e of diamond.edges)
				expect(pos[e.toNode].x).toBeGreaterThanOrEqual(pos[e.fromNode].x + 240);
			const boxes = diamond.nodes.map((n) => ({ ...pos[n.id], width: 240, height: 80 }));
			for (let i = 0; i < boxes.length; i++)
				for (let j = i + 1; j < boxes.length; j++) {
					const a = boxes[i];
					const b = boxes[j];
					expect(
						a.x < b.x + b.width &&
							a.x + a.width > b.x &&
							a.y < b.y + b.height &&
							a.y + a.height > b.y
					).toBe(false);
				}
		});

		it("returns top-left corners, not centres: the leftmost block starts at 0, and neighbours leave the column gap", async () => {
			const d = chain(3);
			const pos = await make()(d, sizesOf(d));
			expect(Math.min(...Object.values(pos).map((p) => p.x))).toBe(0);
			expect(pos.n1.x - (pos.n0.x + 240)).toBeLessThan(400);
			expect(pos.n1.x - (pos.n0.x + 240)).toBeGreaterThan(20);
		});

		it("does not cross edges on a graph that has an order without crossings", async () => {
			const pos = await make()(diamond, sizesOf(diamond));
			const nodes = diamond.nodes.map((n) => ({ id: n.id, width: 240, height: 80 }));
			const edges = diamond.edges.map((e) => ({ from: e.fromNode, to: e.toNode }));
			expect(countCrossings(new Map(Object.entries(pos)), nodes, edges)).toBe(0);
		});

		it("ignores an edge to a block that is not there, and handles a cycle", async () => {
			const d: CanvasDoc = {
				nodes: chain(3).nodes,
				edges: [
					{ id: "a", fromNode: "n0", toNode: "n1" },
					{ id: "b", fromNode: "n1", toNode: "n0" },
					{ id: "c", fromNode: "n1", toNode: "ghost" },
				],
			};
			const pos = await make()(d, sizesOf(d));
			expect(Object.keys(pos).sort()).toEqual(["n0", "n1", "n2"]);
		});

		it("names the package to install when the engine cannot be loaded", async () => {
			const layout =
				name === "dagre"
					? dagreLayout({ load: () => Promise.reject(new Error("Cannot find module")) })
					: elkLayout({ load: () => Promise.reject(new Error("Cannot find module")) });
			await expect(layout(diamond, sizesOf(diamond))).rejects.toThrow(
				name === "dagre" ? "@dagrejs/dagre" : "elkjs"
			);
		});
	});
}

/** A Worker whose other side is `serveLayout` running in this process: the real message protocol, structured-cloned. */
function inProcessWorker() {
	const toWorker = new Set<(e: { data: unknown }) => void>();
	const toPage = new Set<(e: { data: unknown }) => void>();
	const scope = {
		postMessage: (data: unknown) =>
			queueMicrotask(() => {
				for (const f of toPage) f({ data: structuredClone(data) });
			}),
		addEventListener: (_: string, f: (e: { data: unknown }) => void) => toWorker.add(f),
	};
	serveLayout(load, scope);
	let terminated = 0;
	const worker = {
		postMessage: (data: unknown) =>
			queueMicrotask(() => {
				for (const f of toWorker) f({ data: structuredClone(data) });
			}),
		addEventListener: (_: string, f: (e: { data: unknown }) => void) => toPage.add(f),
		removeEventListener: (_: string, f: (e: { data: unknown }) => void) => toPage.delete(f),
		terminate: () => terminated++,
	};
	return { worker: worker as unknown as Worker, terminated: () => terminated };
}

describe("workerLayout", () => {
	for (const engine of ["dagre", "elk"] as const) {
		it(`gives the same positions as ${engine} on the page, through the message protocol`, async () => {
			const inline = await (
				engine === "dagre" ? dagreLayout({ load: load.dagre }) : elkLayout({ load: load.elk })
			)(diamond, sizesOf(diamond));
			const w = inProcessWorker();
			const viaWorker = await workerLayout(() => w.worker, engine)(diamond, sizesOf(diamond));
			expect(viaWorker).toEqual(inline);
		});
	}

	it("answers overlapping requests each with its own result", async () => {
		const w = inProcessWorker();
		const layout = workerLayout(() => w.worker, "dagre");
		const small = chain(2);
		const big = chain(6);
		const [a, b] = await Promise.all([layout(small, sizesOf(small)), layout(big, sizesOf(big))]);
		expect(Object.keys(a)).toHaveLength(2);
		expect(Object.keys(b)).toHaveLength(6);
	});

	it("rejects with the engine's error and keeps working", async () => {
		const w = inProcessWorker();
		const failing = workerLayout(() => w.worker, "nope" as "dagre");
		await expect(failing(diamond, sizesOf(diamond))).rejects.toThrow("nope");
		const ok = await workerLayout(() => w.worker, "dagre")(diamond, sizesOf(diamond));
		expect(Object.keys(ok)).toHaveLength(7);
	});

	it("starts the worker once, on the first layout, and terminate stops it", async () => {
		const w = inProcessWorker();
		let created = 0;
		const layout = workerLayout(() => {
			created++;
			return w.worker;
		}, "dagre");
		expect(created).toBe(0);
		await layout(chain(2), sizesOf(chain(2)));
		await layout(chain(2), sizesOf(chain(2)));
		expect(created).toBe(1);
		layout.terminate();
		expect(w.terminated()).toBe(1);
		await layout(chain(2), sizesOf(chain(2)));
		expect(created).toBe(2);
	});
});
