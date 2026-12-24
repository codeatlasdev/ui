import { describe, expect, spyOn, test } from "bun:test";
import { layeredLayout } from "../../src/lib/canvas/core/layout.js";
import { assignLanes, defaultLeg } from "../../src/lib/canvas/core/route.js";

describe("canvas stays bounded", () => {
	test("one hub with 60k edges", () => {
		const nodes = ["h", "x"].map((id) => ({ id, width: 10, height: 10 }));
		const from = performance.now();
		const out = layeredLayout(nodes, Array(60_000).fill({ from: "h", to: "x" }));
		expect(performance.now() - from).toBeLessThan(1000);
		expect(out.get("x")?.x).toBeGreaterThan(out.get("h")?.x as number);
	});

	test("thousands of edges take the default lane", () => {
		const warn = spyOn(console, "warn").mockImplementation(() => {});
		const edges = Array.from({ length: 4000 }, (_, i) => ({
			id: `${i}`,
			from: { x: 0, y: i },
			to: { x: 500, y: 4000 - i },
			toKey: `${i}`,
		}));
		const from = performance.now();
		const lanes = assignLanes(edges);
		expect(performance.now() - from).toBeLessThan(1000);
		expect(lanes.size).toBe(4000);
		expect(lanes.get("7")).toBe(defaultLeg(edges[7].from, edges[7].to));
		warn.mockRestore();
	});
});

describe("layeredLayout on a deep graph", () => {
	test("a chain of 50k nodes does not overflow the stack", () => {
		const nodes = Array.from({ length: 50_000 }, (_, i) => ({ id: `${i}`, width: 1, height: 1 }));
		const edges = nodes.slice(1).map((n, i) => ({ from: `${i}`, to: n.id }));
		const out = layeredLayout(nodes, edges, { crossings: false });
		expect(out.get("49999")?.x).toBeGreaterThan(out.get("49998")?.x as number);
	});
});
