import { describe, expect, it } from "bun:test";
import { clamp, clamp01 } from "../../src/lib/utils/math.js";

describe("clamp", () => {
	it("keeps a number inside the bounds, infinite ones included", () => {
		expect(clamp(-3, 0, 10)).toBe(0);
		expect(clamp(14, 0, 10)).toBe(10);
		expect(clamp(4, 0, 10)).toBe(4);
		expect(clamp(4, Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY)).toBe(4);
	});

	it("lets the upper bound win when the bounds cross", () => {
		expect(clamp(5, 8, 2)).toBe(2);
	});
});

describe("clamp01", () => {
	it("keeps a number inside 0..1", () => {
		expect(clamp01(-0.2)).toBe(0);
		expect(clamp01(1.4)).toBe(1);
		expect(clamp01(0.3)).toBe(0.3);
	});
});
