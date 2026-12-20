import { describe, expect, it } from "bun:test";
import { layeredLayout } from "../../src/lib/canvas/core/layout.js";
import { assignLanes, defaultLeg, orthogonalPath } from "../../src/lib/canvas/core/route.js";

describe("orthogonalPath", () => {
	it("goes out, across and in with square corners at radius 0", () => {
		expect(orthogonalPath({ x: 0, y: 0 }, { x: 200, y: 100 }, 80, 0)).toBe("M0,0 H80 V100 H200");
		expect(orthogonalPath({ x: 0, y: 100 }, { x: 200, y: 0 }, 80, 0)).toBe("M0,100 H80 V0 H200");
	});

	it("rounds the corners with the radius, never more than the legs allow", () => {
		const d = orthogonalPath({ x: 0, y: 0 }, { x: 200, y: 100 }, 80, 10);
		expect(d).toBe("M0,0 H70 Q80,0 80,10 V90 Q80,100 90,100 H200");
		// A leg of 4px cannot take a radius of 10: the corner shrinks to 4.
		const tight = orthogonalPath({ x: 0, y: 0 }, { x: 200, y: 8 }, 100, 10);
		expect(tight).toContain("Q100,0 100,4");
	});

	it("is a straight line when both ends are level", () => {
		expect(orthogonalPath({ x: 0, y: 50 }, { x: 200, y: 50 }, 100, 10)).toBe("M0,50 H200");
	});
});

describe("defaultLeg", () => {
	it("is the middle between the ends, or a stub past the source when the target is behind", () => {
		expect(defaultLeg({ x: 0, y: 0 }, { x: 200, y: 50 })).toBe(100);
		expect(defaultLeg({ x: 100, y: 0 }, { x: 110, y: 50 }, 12)).toBe(112);
		expect(defaultLeg({ x: 300, y: 0 }, { x: 0, y: 50 }, 12)).toBe(312);
	});
});

describe("assignLanes", () => {
	const e = (id: string, fy: number, ty: number, toKey: string, fx = 0, tx = 300) => ({
		id,
		from: { x: fx, y: fy },
		to: { x: tx, y: ty },
		toKey,
	});

	it("keeps a lone edge between its ends", () => {
		const x = assignLanes([e("a", 0, 100, "t")]).get("a") as number;
		expect(x).toBeGreaterThan(0);
		expect(x).toBeLessThan(300);
	});

	it("gives edges whose vertical legs would overlap different lanes", () => {
		const lanes = assignLanes([e("a", 0, 200, "t1"), e("b", 50, 250, "t2")]);
		expect(lanes.size).toBe(2);
		expect(
			Math.abs((lanes.get("a") as number) - (lanes.get("b") as number))
		).toBeGreaterThanOrEqual(6);
	});

	it("lets edges to one target share a lane, so they enter together", () => {
		const lanes = assignLanes([e("a", 0, 50, "t", 0, 300), e("b", 100, 250, "t", 100, 300)]);
		expect(lanes.get("a")).toBeDefined();
		expect(lanes.get("a")).toBe(lanes.get("b"));
	});

	it("does not trade overlap for nothing: legs that do not overlap in y may share an x", () => {
		const lanes = assignLanes([e("a", 0, 40, "t1"), e("b", 500, 540, "t2")]);
		expect(lanes.get("a")).toBeDefined();
		expect(lanes.get("a")).toBe(lanes.get("b"));
	});

	it("is deterministic", () => {
		const edges = [e("a", 0, 200, "t1"), e("b", 50, -100, "t2"), e("c", 80, 120, "t3")];
		expect(assignLanes(edges).size).toBe(3);
		expect([...assignLanes(edges)]).toEqual([...assignLanes(edges)]);
	});
});

describe("layeredLayout", () => {
	const n = (id: string, width = 240, height = 80) => ({ id, width, height });

	it("puts each node one column to the right of what feeds it", () => {
		const p = layeredLayout(
			[n("a"), n("b"), n("c")],
			[
				{ from: "a", to: "b" },
				{ from: "b", to: "c" },
			],
			{ gapX: 100 }
		);
		expect(p.get("b")?.x).toBe((p.get("a")?.x as number) + 240 + 100);
		expect(p.get("c")?.x).toBe((p.get("b")?.x as number) + 240 + 100);
	});

	it("stacks the targets of one node in the order of its edges, without overlap", () => {
		const p = layeredLayout(
			[n("a"), n("c"), n("b")],
			[
				{ from: "a", to: "b" },
				{ from: "a", to: "c" },
			],
			{ gapY: 40 }
		);
		const b = p.get("b") as { x: number; y: number };
		const c = p.get("c") as { x: number; y: number };
		expect(b.x).toBe(c.x);
		expect(b.y).toBeLessThan(c.y);
		expect(c.y - b.y).toBeGreaterThanOrEqual(80 + 40);
	});

	it("uses the measured size of each node", () => {
		const p = layeredLayout([n("a", 400), n("b")], [{ from: "a", to: "b" }], { gapX: 50 });
		expect((p.get("b")?.x as number) - (p.get("a")?.x as number)).toBe(450);
	});

	it("terminates on a cycle and places every node", () => {
		const p = layeredLayout(
			[n("a"), n("b")],
			[
				{ from: "a", to: "b" },
				{ from: "b", to: "a" },
			]
		);
		expect(p.size).toBe(2);
	});

	it("places disconnected nodes in column zero without overlap", () => {
		const p = layeredLayout([n("a"), n("b")], []);
		expect(p.get("a")?.x).toBe(p.get("b")?.x);
		expect(Math.abs((p.get("a")?.y as number) - (p.get("b")?.y as number))).toBeGreaterThanOrEqual(
			80
		);
	});

	it("ignores edges to unknown nodes", () => {
		expect(layeredLayout([n("a")], [{ from: "a", to: "zzz" }]).size).toBe(1);
	});
});
