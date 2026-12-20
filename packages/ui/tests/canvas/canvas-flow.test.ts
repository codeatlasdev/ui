import { describe, expect, it } from "bun:test";
import { anchorOf, portAnchor, topologicalOrder } from "../../src/lib/canvas/core/ports.js";
import type { CanvasDoc } from "../../src/lib/canvas/core/types.js";
import {
	checkConnection,
	defineBlocks,
	portsOf,
	validTargets,
} from "../../src/lib/canvas/flow/blocks.js";
import { flowStart, placeFree } from "../../src/lib/canvas/flow/start.js";

const blocks = defineBlocks({
	trigger: { label: "Trigger", ports: { out: { kind: "source", type: "flow" } } },
	message: {
		label: "Message",
		ports: { in: { kind: "target", accepts: ["flow"] }, out: { kind: "source", type: "flow" } },
	},
	decision: {
		label: "Decision",
		ports: {
			in: { kind: "target", accepts: ["flow"] },
			yes: { kind: "source", type: "flow", label: "Yes" },
			no: { kind: "source", type: "flow", label: "No", max: 1 },
		},
	},
	data: { label: "Data", ports: { value: { kind: "source", type: "data" } } },
});
const n = (id: string, type: string, x = 0) => ({ id, type, x, y: 0, width: 240, height: 80 });
const flow: CanvasDoc = {
	nodes: [n("t", "trigger"), n("m", "message", 300), n("d", "decision", 600), n("x", "data", 900)],
	edges: [{ id: "e1", fromNode: "t", fromPort: "out", toNode: "m", toPort: "in" }],
};

describe("portAnchor", () => {
	const r = { x: 100, y: 200, width: 240, height: 80 };
	it("spreads the ports of a side evenly along it", () => {
		expect(portAnchor(r, "right", 0, 1)).toEqual({ x: 340, y: 240 });
		expect(portAnchor(r, "right", 0, 2).y).toBeCloseTo(200 + 80 / 3, 9);
		expect(portAnchor(r, "right", 1, 2).y).toBeCloseTo(200 + (80 * 2) / 3, 9);
		expect(portAnchor(r, "left", 0, 1)).toEqual({ x: 100, y: 240 });
		expect(portAnchor(r, "top", 0, 1)).toEqual({ x: 220, y: 200 });
		expect(portAnchor(r, "bottom", 0, 3).x).toBeCloseTo(100 + 60, 9);
	});

	it("anchorOf finds a port by id among its side, or the middle of the fallback side", () => {
		const ports = [
			{ id: "in", side: "left" as const, kind: "target" as const },
			{ id: "yes", side: "right" as const, kind: "source" as const },
			{ id: "no", side: "right" as const, kind: "source" as const },
		];
		expect(anchorOf(r, ports, "no", "right").y).toBeCloseTo(200 + (80 * 2) / 3, 9);
		expect(anchorOf(r, ports, "in", "right")).toEqual({ x: 100, y: 240 });
		expect(anchorOf(r, ports, undefined, "left")).toEqual({ x: 100, y: 240 });
		expect(anchorOf(r, ports, "nope", "right")).toEqual({ x: 340, y: 240 });
	});
});

describe("topologicalOrder", () => {
	it("lists sources before what they feed, keeping the given order among equals", () => {
		const order = topologicalOrder(
			["c", "a", "b"],
			[
				{ from: "a", to: "b" },
				{ from: "b", to: "c" },
			]
		);
		expect(order).toEqual(["a", "b", "c"]);
		expect(topologicalOrder(["x", "y"], [])).toEqual(["x", "y"]);
	});

	it("includes every node on a cycle, once", () => {
		const o = topologicalOrder(
			["a", "b"],
			[
				{ from: "a", to: "b" },
				{ from: "b", to: "a" },
			]
		);
		expect([...o].sort()).toEqual(["a", "b"]);
	});
});

describe("portsOf", () => {
	it("turns a block's ports into sides: sources right, targets left", () => {
		const ports = portsOf(blocks, flow.nodes[2]);
		expect(ports.map((p) => [p.id, p.side, p.kind, p.label])).toEqual([
			["in", "left", "target", undefined],
			["yes", "right", "source", "Yes"],
			["no", "right", "source", "No"],
		]);
	});

	it("gives an unknown block no ports", () => {
		expect(portsOf(blocks, n("q", "nope"))).toEqual([]);
	});
});

describe("checkConnection", () => {
	const from = { node: "m", port: "out" };
	const to = { node: "d", port: "in" };

	it("accepts a source into a target of the same type", () => {
		expect(checkConnection(blocks, flow, from, to)).toBeUndefined();
	});

	it("rejects with the reason", () => {
		expect(checkConnection(blocks, flow, from, { node: "m", port: "in" })).toBe("self");
		expect(checkConnection(blocks, flow, to, from)).toBe("direction");
		expect(checkConnection(blocks, flow, { node: "x", port: "value" }, to)).toBe("type");
		expect(
			checkConnection(blocks, flow, { node: "t", port: "out" }, { node: "m", port: "in" })
		).toBe("duplicate");
		expect(checkConnection(blocks, flow, { node: "zzz", port: "out" }, to)).toBe("unknown");
		expect(checkConnection(blocks, flow, from, { node: "d", port: "nope" })).toBe("unknown");
	});

	it("rejects a source that is full (max)", () => {
		const full = {
			...flow,
			edges: [
				...flow.edges,
				{ id: "e2", fromNode: "d", fromPort: "no", toNode: "m", toPort: "in" },
			],
		};
		expect(
			checkConnection(blocks, full, { node: "d", port: "no" }, { node: "m", port: "in" })
		).toBe("duplicate");
		const full2 = {
			...flow,
			edges: [...flow.edges, { id: "e2", fromNode: "d", fromPort: "no", toNode: "t", toPort: "x" }],
		};
		expect(
			checkConnection(blocks, full2, { node: "d", port: "no" }, { node: "m", port: "in" })
		).toBe("full");
	});

	it("lets isValidConnection refuse what the types allow", () => {
		expect(checkConnection(blocks, flow, from, to, () => false)).toBe("custom");
		expect(checkConnection(blocks, flow, from, to, (_f, t) => t.node === "d")).toBeUndefined();
	});
});

describe("validTargets", () => {
	it("lists every target port the source may connect to", () => {
		const targets = validTargets(blocks, flow, { node: "d", port: "yes" });
		expect(targets).toEqual([{ node: "m", port: "in" }]);
		expect(validTargets(blocks, flow, { node: "m", port: "out" })).toEqual([
			{ node: "d", port: "in" },
		]);
		expect(validTargets(blocks, flow, { node: "x", port: "value" })).toEqual([]);
	});
});

describe("flowStart", () => {
	const chain: CanvasDoc = {
		nodes: ["a", "b", "c", "d", "e", "f"].map((id, i) => ({
			id,
			x: i * 400,
			y: 0,
			width: 240,
			height: 80,
		})),
		edges: [
			{ id: "1", fromNode: "a", toNode: "b" },
			{ id: "2", fromNode: "b", toNode: "c" },
			{ id: "3", fromNode: "c", toNode: "d" },
			{ id: "4", fromNode: "d", toNode: "e" },
			{ id: "5", fromNode: "e", toNode: "f" },
		],
	};

	it("covers the trigger and the next three blocks, not the whole flow", () => {
		expect(flowStart(chain)).toEqual({ x: 0, y: 0, width: 3 * 400 + 240, height: 80 });
	});

	it("starts at the block nothing points to, wherever it sits in the list", () => {
		const shuffled = { ...chain, nodes: [...chain.nodes].reverse() };
		expect(flowStart(shuffled)?.x).toBe(0);
	});

	it("follows edges in order, so a branch's first output comes first", () => {
		const tree: CanvasDoc = {
			nodes: [
				{ id: "t", x: 0, y: 0, width: 100, height: 50 },
				{ id: "x", x: 200, y: 0, width: 100, height: 50 },
				{ id: "y", x: 200, y: 100, width: 100, height: 50 },
				{ id: "z", x: 200, y: 200, width: 100, height: 50 },
				{ id: "w", x: 200, y: 300, width: 100, height: 50 },
			],
			edges: ["x", "y", "z", "w"].map((to) => ({ id: to, fromNode: "t", toNode: to })),
		};
		expect(flowStart(tree)).toEqual({ x: 0, y: 0, width: 300, height: 250 });
	});

	it("has nothing to show for an empty flow", () => {
		expect(flowStart({ nodes: [], edges: [] })).toBeUndefined();
	});
});

describe("placeFree", () => {
	const size = { width: 240, height: 80 };
	it("keeps a free spot", () => {
		expect(
			placeFree({ x: 10, y: 20 }, size, [{ x: 1000, y: 1000, width: 50, height: 50 }])
		).toEqual({ x: 10, y: 20 });
	});

	it("steps diagonally until it clears the node there", () => {
		const taken = [{ x: 10, y: 20, width: 240, height: 80 }];
		expect(placeFree({ x: 10, y: 20 }, size, taken, 24)).toEqual({ x: 106, y: 116 });
	});
});
