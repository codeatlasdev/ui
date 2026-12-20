import { describe, expect, it } from "bun:test";
import { countCrossings, layeredLayout } from "../../src/lib/canvas/core/layout.js";

// #801: nested spans (an edge whose ends span the ends of another) cross however the lanes are chosen.
// Only reordering the nodes of a column removes them.

const n = (id: string, width = 200, height = 80) => ({ id, width, height });
const E = (from: string, to: string) => ({ from, to });

function rng(seed: number) {
	let s = seed;
	return () => {
		s = (s * 1664525 + 1013904223) % 4294967296;
		return s / 4294967296;
	};
}

/** The same graph with node order shuffled, so the first-reached order is the unlucky one. */
function randomLayered(seed: number, layers: number, width: number) {
	const r = rng(seed);
	const nodes: ReturnType<typeof n>[] = [];
	const columns: string[][] = [];
	for (let l = 0; l < layers; l++) {
		columns.push([]);
		const count = 2 + Math.floor(r() * (width - 1));
		for (let i = 0; i < count; i++) {
			const id = `n${l}_${i}`;
			columns[l].push(id);
			nodes.push(n(id));
		}
	}
	const edges: { from: string; to: string }[] = [];
	for (let l = 0; l + 1 < layers; l++)
		for (const to of columns[l + 1]) {
			const from = columns[l][Math.floor(r() * columns[l].length)];
			edges.push(E(from, to));
			if (r() < 0.4) edges.push(E(columns[l][Math.floor(r() * columns[l].length)], to));
		}
	// Every node of a layer must have an incoming edge for the layer to be the column; the first layer has none.
	for (let i = nodes.length - 1; i > 0; i--) {
		const j = Math.floor(r() * (i + 1));
		[nodes[i], nodes[j]] = [nodes[j], nodes[i]];
	}
	return { nodes, edges };
}

describe("countCrossings", () => {
	it("is 0 for a chain and counts one crossing for two swapped edges", () => {
		const nodes = [n("a"), n("b"), n("c"), n("d")];
		const pos = new Map([
			["a", { x: 0, y: 0 }],
			["b", { x: 0, y: 200 }],
			["c", { x: 400, y: 0 }],
			["d", { x: 400, y: 200 }],
		]);
		expect(countCrossings(pos, nodes, [E("a", "c"), E("b", "d")])).toBe(0);
		expect(countCrossings(pos, nodes, [E("a", "d"), E("b", "c")])).toBe(1);
	});

	it("does not count edges that share an end", () => {
		const nodes = [n("a"), n("b"), n("c")];
		const pos = new Map([
			["a", { x: 0, y: 0 }],
			["b", { x: 0, y: 200 }],
			["c", { x: 400, y: 100 }],
		]);
		expect(countCrossings(pos, nodes, [E("a", "c"), E("b", "c")])).toBe(0);
	});
});

describe("layeredLayout crossings", () => {
	// a feeds x then z; b feeds y: in first-reached order the column is x, z, y... (x, z) from a, y from b.
	// c feeds z too, which pulls z under y and makes a's second output cross b's.
	const nodes = [n("a"), n("b"), n("c"), n("x"), n("y"), n("z")];
	const nested = [E("a", "x"), E("a", "z"), E("b", "y"), E("c", "y"), E("c", "x")];

	it("reorders a column so nested spans stop crossing", () => {
		const plain = layeredLayout(nodes, nested, { crossings: false });
		const better = layeredLayout(nodes, nested);
		expect(countCrossings(plain, nodes, nested)).toBeGreaterThan(0);
		expect(countCrossings(better, nodes, nested)).toBeLessThan(
			countCrossings(plain, nodes, nested)
		);
	});

	it("is never worse than the first-reached order, on random layered graphs", () => {
		let improved = 0;
		for (let seed = 1; seed <= 60; seed++) {
			const g = randomLayered(seed, 4, 6);
			const plain = countCrossings(
				layeredLayout(g.nodes, g.edges, { crossings: false }),
				g.nodes,
				g.edges
			);
			const better = countCrossings(layeredLayout(g.nodes, g.edges), g.nodes, g.edges);
			expect(better).toBeLessThanOrEqual(plain);
			if (better < plain) improved++;
		}
		expect(improved).toBeGreaterThan(10);
	});

	it("keeps the order of a block's outputs when that is already crossing-free", () => {
		const g = [n("d"), n("yes"), n("no")];
		const p = layeredLayout(g, [E("d", "yes"), E("d", "no")]);
		expect((p.get("yes") as { y: number }).y).toBeLessThan((p.get("no") as { y: number }).y);
	});

	it("is deterministic and keeps every node", () => {
		const g = randomLayered(7, 5, 5);
		const a = layeredLayout(g.nodes, g.edges);
		expect([...a]).toEqual([...layeredLayout(g.nodes, g.edges)]);
		expect(a.size).toBe(g.nodes.length);
	});

	it("counts the crossing an edge makes with the nodes between its layers", () => {
		// a -> d skips the middle layer: it must not be ignored when it crosses b -> c.
		const g = [n("a"), n("b"), n("c"), n("d"), n("e")];
		const e = [E("a", "c"), E("b", "d"), E("a", "e"), E("c", "e")];
		const p = layeredLayout(g, e);
		expect(countCrossings(p, g, e)).toBeLessThanOrEqual(
			countCrossings(layeredLayout(g, e, { crossings: false }), g, e)
		);
	});
});
