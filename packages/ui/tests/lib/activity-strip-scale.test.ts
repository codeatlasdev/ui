import { describe, expect, it } from "bun:test";
import { stripGeometry } from "../../src/lib/components/ActivityStrip/strip-scale.ts";

// #1787: chat traffic is received >> sent; on one scale with the axis at 50% the sent half stays empty.
const data = [
	{ label: "1h", a: 100, b: 5 },
	{ label: "2h", a: 40, b: 10 },
];

describe("ActivityStrip geometry (#1787)", () => {
	it("shared scale, centred axis: as before", () => {
		const g = stripGeometry(data, { scale: "shared", axis: "center" });
		expect(g.axis).toBe(50);
		expect([g.a(100), g.a(40), g.b(10)]).toEqual([100, 40, 10]);
	});

	it("side scale fills each side up to its own peak", () => {
		const g = stripGeometry(data, { scale: "side", axis: "center" });
		expect([g.a(100), g.a(40), g.b(10), g.b(5)]).toEqual([100, 40, 100, 50]);
	});

	it("proportional axis splits the height by the peaks, held between 20% and 80%", () => {
		expect(stripGeometry(data, { scale: "side", axis: "proportional" }).axis).toBe(80);
		const even = [{ label: "x", a: 30, b: 10 }];
		expect(stripGeometry(even, { scale: "side", axis: "proportional" }).axis).toBe(75);
		const below = [{ label: "x", a: 1, b: 99 }];
		expect(stripGeometry(below, { scale: "side", axis: "proportional" }).axis).toBe(20);
	});

	it("an empty side or no data never divides by zero", () => {
		const up = stripGeometry([{ a: 0 }], { scale: "side", axis: "proportional" });
		expect([up.axis, up.a(0), up.b(0)]).toEqual([50, 0, 0]);
	});
});
