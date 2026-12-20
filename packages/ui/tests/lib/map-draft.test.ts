import { describe, expect, it } from "bun:test";
import { canFinish, type DraftPoint, draftShape } from "../../src/lib/map/interact/draft.ts";

const a: DraftPoint = [0, 0];
const b: DraftPoint = [1, 0];
const c: DraftPoint = [1, 1];
const d: DraftPoint = [0, 1];

describe("draftShape", () => {
	it("is empty with no vertex", () => {
		expect(draftShape([])).toEqual({ line: null, polygon: null, handles: [] });
	});

	it("shows only a handle for one vertex", () => {
		expect(draftShape([a])).toEqual({ line: null, polygon: null, handles: [a] });
	});

	it("draws a line under three points", () => {
		expect(draftShape([a, b])).toEqual({ line: [a, b], polygon: null, handles: [a, b] });
	});

	it("draws a polygon from three vertices, with a handle on each", () => {
		const shape = draftShape([a, b, c]);
		expect(shape.polygon).toEqual([a, b, c]);
		expect(shape.line).toBeNull();
		expect(shape.handles).toEqual([a, b, c]);
		expect(draftShape([a, b, c, d]).polygon).toEqual([a, b, c, d]);
	});

	it("lets the preview follow the pointer without adding a handle", () => {
		const shape = draftShape([a], c);
		expect(shape.line).toEqual([a, c]);
		expect(shape.handles).toEqual([a]);
		const closed = draftShape([a, b], c);
		expect(closed.polygon).toEqual([a, b, c]);
		expect(closed.handles).toEqual([a, b]);
	});

	it("draws nothing for a pointer alone", () => {
		expect(draftShape([], c)).toEqual({ line: null, polygon: null, handles: [] });
	});
});

describe("canFinish", () => {
	it("needs at least three vertices, or minVertices when larger", () => {
		expect(canFinish([a, b])).toBe(false);
		expect(canFinish([a, b, c])).toBe(true);
		expect(canFinish([a, b, c], 4)).toBe(false);
		expect(canFinish([a, b, c, d], 4)).toBe(true);
	});

	it("never accepts fewer than three even when minVertices is lower", () => {
		expect(canFinish([a, b], 1)).toBe(false);
	});
});
