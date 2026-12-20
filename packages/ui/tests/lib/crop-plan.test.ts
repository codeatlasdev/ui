import { describe, expect, it } from "bun:test";
import { cropPlan, FOCAL_STEP, focalFromCrop, moveFocal } from "../../src/lib/forms/crop.ts";

const wide = { width: 3000, height: 1500 };
const slot = { w: 16, h: 9 };

// #1217: the plan is pure: source size, aspect and focal point in; crop rectangle and output size out.
describe("cropPlan (#1217)", () => {
	it("3000x1500 at 16:9 outputs 3840x2160 with the ratio inside 1e-2", () => {
		const p = cropPlan({ src: wide, aspect: slot });
		expect(p.output).toEqual({ width: 3840, height: 2160 });
		expect(p.retina).toBe(2);
		expect(Math.abs(p.crop.width / p.crop.height - 16 / 9)).toBeLessThan(1e-2);
		expect(p.crop.height).toBe(1500);
	});

	it("a slot given in pixels gives the same output as its ratio", () => {
		expect(cropPlan({ src: wide, aspect: { w: 1920, h: 1080 } }).output).toEqual({
			width: 3840,
			height: 2160,
		});
	});

	it("retina 1 halves the output and a portrait slot swaps the edges", () => {
		expect(cropPlan({ src: wide, aspect: slot, retina: 1 }).output).toEqual({
			width: 1920,
			height: 1080,
		});
		expect(cropPlan({ src: wide, aspect: { w: 9, h: 16 }, retina: 1 }).output).toEqual({
			width: 1080,
			height: 1920,
		});
	});

	it("focal 0 and 1 put the frame on the edges and 0.5 centers it", () => {
		const left = cropPlan({ src: wide, aspect: slot, focal: { x: 0, y: 0 } }).crop;
		const right = cropPlan({ src: wide, aspect: slot, focal: { x: 1, y: 1 } }).crop;
		const mid = cropPlan({ src: wide, aspect: slot }).crop;
		expect(left.left).toBe(0);
		expect(right.left + right.width).toBe(3000);
		expect(mid.left).toBe(Math.round((3000 - mid.width) / 2));
	});

	it("never leaves the source, whatever the focal point", () => {
		for (const x of [-5, -0.1, 0, 0.3, 1, 1.4, 99])
			for (const y of [-2, 0, 0.5, 1, 7]) {
				const { crop } = cropPlan({ src: wide, aspect: slot, focal: { x, y } });
				expect(crop.left).toBeGreaterThanOrEqual(0);
				expect(crop.top).toBeGreaterThanOrEqual(0);
				expect(crop.left + crop.width).toBeLessThanOrEqual(3000);
				expect(crop.top + crop.height).toBeLessThanOrEqual(1500);
			}
	});

	it("a tall source slides the frame vertically", () => {
		const tall = { width: 1000, height: 3000 };
		const top = cropPlan({ src: tall, aspect: slot, focal: { x: 0.5, y: 0 } }).crop;
		const bottom = cropPlan({ src: tall, aspect: slot, focal: { x: 0.5, y: 1 } }).crop;
		expect(top).toMatchObject({ left: 0, top: 0, width: 1000 });
		expect(bottom.top + bottom.height).toBe(3000);
	});

	it("a degenerate input never produces NaN", () => {
		const p = cropPlan({ src: { width: 0, height: 0 }, aspect: slot });
		expect(Object.values(p.crop).every(Number.isFinite)).toBe(true);
		expect(Object.values(p.output).every(Number.isFinite)).toBe(true);
	});
});

describe("focalFromCrop and moveFocal (#1217)", () => {
	it("is the inverse of cropPlan", () => {
		for (const f of [
			{ x: 0, y: 0 },
			{ x: 0.25, y: 0.5 },
			{ x: 1, y: 1 },
		]) {
			const { crop } = cropPlan({ src: wide, aspect: slot, focal: f });
			expect(focalFromCrop(wide, crop).x).toBeCloseTo(f.x, 2);
		}
	});

	it("a frame that fills an axis has the centered focal on it", () => {
		const { crop } = cropPlan({ src: wide, aspect: slot });
		expect(focalFromCrop(wide, crop).y).toBe(0.5);
	});

	it("moves in steps of 0.02 and stays inside 0..1", () => {
		expect(FOCAL_STEP).toBe(0.02);
		const m = moveFocal({ x: 0.5, y: 0.5 }, 1, -1);
		expect(m.x).toBeCloseTo(0.52, 10);
		expect(m.y).toBeCloseTo(0.48, 10);
		expect(moveFocal({ x: 0.99, y: 0.01 }, 1, -1)).toEqual({ x: 1, y: 0 });
	});
});
