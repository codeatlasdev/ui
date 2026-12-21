import { describe, expect, it } from "bun:test";
import { pickNeighbor, type SpatialBox } from "../../src/lib/actions/spatial-pick.js";

// #1151: which element a remote's arrow key lands on. Pure geometry, no DOM.
const box = (left: number, top: number, w = 100, h = 100): SpatialBox => ({
	left,
	top,
	right: left + w,
	bottom: top + h,
});
// A 3x2 grid, 20px gaps: ids 0 1 2 / 3 4 5.
const grid = [0, 1, 2, 3, 4, 5].map((i) => box((i % 3) * 120, Math.floor(i / 3) * 120));

describe("pickNeighbor (#1151)", () => {
	it("goes to the nearest element on the side of the arrow", () => {
		expect(pickNeighbor(grid[0], grid.slice(1), "right")).toBe(0);
		expect(pickNeighbor(grid[4], [grid[3], grid[5], grid[1]], "left")).toBe(0);
		expect(pickNeighbor(grid[4], [grid[3], grid[5], grid[1]], "up")).toBe(2);
		expect(pickNeighbor(grid[1], [grid[0], grid[4], grid[2]], "down")).toBe(1);
	});

	it("is -1 when nothing lies that way", () => {
		expect(pickNeighbor(grid[2], [grid[0], grid[1], grid[5]], "right")).toBe(-1);
		expect(pickNeighbor(grid[0], [grid[1], grid[3]], "up")).toBe(-1);
		expect(pickNeighbor(grid[0], [], "down")).toBe(-1);
	});

	it("prefers a row-mate far away to a near element on another row", () => {
		const far = box(600, 0);
		const diagonal = box(110, 150);
		expect(pickNeighbor(grid[0], [diagonal, far], "right")).toBe(1);
	});

	it("falls back to the nearest diagonal when no element lines up", () => {
		expect(pickNeighbor(box(0, 0), [box(400, 300), box(150, 250)], "right")).toBe(1);
	});

	it("among row-mates takes the closest, whatever the order", () => {
		expect(pickNeighbor(box(0, 0), [box(500, 0), box(130, 10), box(300, 0)], "right")).toBe(1);
	});

	it("ignores elements that overlap the origin from behind", () => {
		expect(pickNeighbor(box(200, 0), [box(150, 0, 100, 100)], "right")).toBe(-1);
	});

	it("ignores an element inside the origin, even past its centre", () => {
		expect(pickNeighbor(box(0, 0, 300, 100), [box(200, 20, 50, 50)], "right")).toBe(-1);
	});
});
