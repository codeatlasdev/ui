import { describe, expect, it } from "bun:test";
import {
	hitTest,
	insertAfter,
	midpoints,
	moveTo,
	removeAt,
} from "../../src/lib/map/interact/edit.ts";

type P = [number, number];
const sq: P[] = [
	[0, 0],
	[10, 0],
	[10, 10],
	[0, 10],
];

describe("midpoints", () => {
	it("gives one per edge of the closed ring", () => {
		expect(midpoints(sq)).toEqual([
			[5, 0],
			[10, 5],
			[5, 10],
			[0, 5],
		]);
	});

	it("is empty under three vertices", () => {
		expect(
			midpoints([
				[0, 0],
				[1, 1],
			])
		).toEqual([]);
	});
});

describe("moveTo", () => {
	it("replaces one vertex and leaves the input alone", () => {
		const out = moveTo(sq, 2, [11, 12]);
		expect(out[2]).toEqual([11, 12]);
		expect(out).toHaveLength(4);
		expect(sq[2]).toEqual([10, 10]);
	});
});

describe("insertAfter", () => {
	it("puts the midpoint of the edge after the vertex, and says where", () => {
		const { draft, index } = insertAfter(sq, 0);
		expect(draft).toHaveLength(5);
		expect(draft[1]).toEqual([5, 0]);
		expect(index).toBe(1);
	});

	it("closes the ring after the last vertex", () => {
		const { draft, index } = insertAfter(sq, 3);
		expect(draft).toHaveLength(5);
		expect(draft[4]).toEqual([0, 5]);
		expect(index).toBe(4);
	});
});

describe("removeAt", () => {
	it("drops the vertex", () => {
		expect(removeAt(sq, 1)).toEqual([sq[0], sq[2], sq[3]]);
	});

	it("refuses to leave fewer than three vertices", () => {
		expect(removeAt(sq.slice(0, 3), 0)).toBeNull();
		expect(removeAt(sq, 0, 4)).toBeNull();
	});
});

describe("hitTest", () => {
	const screen = [
		{ x: 0, y: 0 },
		{ x: 100, y: 0 },
		{ x: 100, y: 100 },
		{ x: 0, y: 100 },
	];

	it("finds the vertex within the radius", () => {
		expect(hitTest(screen, 103, 4, 10)).toEqual({ kind: "vertex", index: 1 });
	});

	it("finds the midpoint of an edge, indexed by its first vertex", () => {
		expect(hitTest(screen, 50, 3, 10)).toEqual({ kind: "mid", index: 0 });
		expect(hitTest(screen, 2, 50, 10)).toEqual({ kind: "mid", index: 3 });
	});

	it("prefers the vertex when both are in range", () => {
		const close = [
			{ x: 0, y: 0 },
			{ x: 12, y: 0 },
			{ x: 12, y: 50 },
		];
		expect(hitTest(close, 2, 0, 10)?.kind).toBe("vertex");
	});

	it("is null away from every handle", () => {
		expect(hitTest(screen, 50, 50, 10)).toBeNull();
	});

	it("has no midpoints under three vertices", () => {
		expect(hitTest(screen.slice(0, 2), 50, 0, 10)).toBeNull();
	});
});
