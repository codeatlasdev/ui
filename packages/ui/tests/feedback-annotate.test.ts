import { describe, expect, it } from "bun:test";
import { arrowHead, clamp01, moveCursor, normalizeRect } from "../src/lib/feedback/annotate.js";

describe("clamp01", () => {
	it("keeps a number inside 0..1", () => {
		expect(clamp01(-0.2)).toBe(0);
		expect(clamp01(1.4)).toBe(1);
		expect(clamp01(0.3)).toBe(0.3);
	});
});

describe("normalizeRect", () => {
	it("orders the corners whatever the drag direction", () => {
		const r = normalizeRect({ x: 0.6, y: 0.7 }, { x: 0.2, y: 0.1 });
		expect([r.x, r.y, r.w, r.h]).toEqual([
			0.2,
			0.1,
			expect.closeTo(0.4, 5),
			expect.closeTo(0.6, 5),
		]);
	});
});

describe("moveCursor", () => {
	const p = { x: 0.5, y: 0.5 };
	it("an arrow moves 1% and Shift moves 10%", () => {
		expect(moveCursor(p, "ArrowRight", false).x).toBeCloseTo(0.51, 5);
		expect(moveCursor(p, "ArrowLeft", true).x).toBeCloseTo(0.4, 5);
		expect(moveCursor(p, "ArrowDown", false).y).toBeCloseTo(0.51, 5);
		expect(moveCursor(p, "ArrowUp", true).y).toBeCloseTo(0.4, 5);
	});
	it("never leaves the picture", () => {
		expect(moveCursor({ x: 1, y: 0 }, "ArrowRight", true)).toEqual({ x: 1, y: 0 });
		expect(moveCursor({ x: 0, y: 0 }, "ArrowUp", false)).toEqual({ x: 0, y: 0 });
	});
	it("another key leaves it where it is", () => {
		expect(moveCursor(p, "a", false)).toEqual(p);
	});
});

describe("arrowHead", () => {
	it("two points behind the tip, symmetric around the line", () => {
		const [l, r] = arrowHead({ x: 0, y: 0 }, { x: 10, y: 0 }, 2);
		expect(l.x).toBeLessThan(10);
		expect(r.x).toBeCloseTo(l.x, 5);
		expect(l.y).toBeCloseTo(-r.y, 5);
		expect(Math.hypot(l.x - 10, l.y)).toBeCloseTo(2, 5);
	});
	it("a zero-length arrow does not produce NaN", () => {
		const [l, r] = arrowHead({ x: 1, y: 1 }, { x: 1, y: 1 }, 2);
		expect(Number.isNaN(l.x + l.y + r.x + r.y)).toBe(false);
	});
});
