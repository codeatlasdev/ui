import { describe, expect, it } from "bun:test";
import {
	clampIndex,
	classifyRelease,
	segmentStates,
	tapZone,
} from "../../src/lib/social/stories.js";

const rect = { left: 100, width: 400 };

describe("tapZone", () => {
	it("right half goes forward, left half goes back", () => {
		expect(tapZone(400, rect)).toBe("next");
		expect(tapZone(150, rect)).toBe("prev");
	});
	it("the exact middle goes forward", () => {
		expect(tapZone(300, rect)).toBe("next");
	});
	it("mirrors in a right-to-left page", () => {
		expect(tapZone(400, rect, true)).toBe("prev");
		expect(tapZone(150, rect, true)).toBe("next");
	});
});

describe("clampIndex", () => {
	it("stays inside 0..count-1", () => {
		expect(clampIndex(-3, 5)).toBe(0);
		expect(clampIndex(9, 5)).toBe(4);
		expect(clampIndex(2, 5)).toBe(2);
	});
	it("is 0 for an empty list", () => {
		expect(clampIndex(3, 0)).toBe(0);
	});
});

describe("classifyRelease", () => {
	it("a short still press is a tap", () => {
		expect(classifyRelease({ dx: 2, dy: 1, ms: 90 })).toBe("tap");
	});
	it("a press held 200 ms or more is a hold, not a tap", () => {
		expect(classifyRelease({ dx: 0, dy: 0, ms: 200 })).toBe("hold");
	});
	it("a long downward drag closes, however long it took", () => {
		expect(classifyRelease({ dx: 10, dy: 120, ms: 400 })).toBe("close");
	});
	it("a short downward drag does not close", () => {
		expect(classifyRelease({ dx: 0, dy: 60, ms: 100 })).toBe("none");
	});
	it("a diagonal drag does not close", () => {
		expect(classifyRelease({ dx: 150, dy: 130, ms: 100 })).toBe("none");
	});
	it("an upward drag does not close", () => {
		expect(classifyRelease({ dx: 0, dy: -200, ms: 100 })).toBe("none");
	});
});

describe("segmentStates", () => {
	it("marks earlier segments done, the current one active, later ones todo", () => {
		expect(segmentStates(1, 4)).toEqual(["done", "active", "todo", "todo"]);
	});
	it("is empty for no items", () => {
		expect(segmentStates(0, 0)).toEqual([]);
	});
});
