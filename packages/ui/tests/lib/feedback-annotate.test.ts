import { describe, expect, it } from "bun:test";
import { drawShapes } from "../../src/lib/feedback/annotate-paint.js";
import { arrowHead, moveCursor, normalizeRect } from "../../src/lib/feedback/annotate.js";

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

// #2320: what a Hide box covers must be gone from the saved picture.
describe("drawShapes hide (#2320)", () => {
	it("fills whole pixels with one opaque colour, past the fractional edges", () => {
		const fills: { style: string; rect: number[] }[] = [];
		const g = {
			fillStyle: "",
			fillRect(...rect: number[]) {
				fills.push({ style: this.fillStyle, rect });
			},
		};
		// Corners at 10.4..50.6 by 20.5..40.2 px: every touched pixel is covered, so no edge is blended.
		drawShapes(
			g as unknown as CanvasRenderingContext2D,
			[{ kind: "hide", a: { x: 0.506, y: 0.402 }, b: { x: 0.104, y: 0.205 } }],
			100,
			100
		);
		expect(fills.map((f) => f.rect)).toEqual([[10, 20, 41, 21]]);
		expect(fills[0].style).toMatch(/^#[0-9a-f]{6}$/i);
	});
});

// #2320: nothing drawn later may reach over a hidden box.
describe("drawShapes order (#2320)", () => {
	it("draws every Hide box last", () => {
		const calls: string[] = [];
		const g = new Proxy({} as Record<string, unknown>, {
			get: (t, k: string) => t[k] ?? ((..._a: unknown[]) => calls.push(k)),
		});
		drawShapes(
			g as unknown as CanvasRenderingContext2D,
			[
				{ kind: "hide", a: { x: 0, y: 0 }, b: { x: 1, y: 1 } },
				{ kind: "arrow", a: { x: 0, y: 0 }, b: { x: 1, y: 1 } },
				{ kind: "text", at: { x: 0.5, y: 0.5 }, text: "n" },
			],
			100,
			100
		);
		expect(calls.at(-1)).toBe("fillRect");
	});
});
