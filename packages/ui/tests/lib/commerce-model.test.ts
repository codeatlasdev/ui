import { describe, expect, it } from "bun:test";
import {
	currentTier,
	type PriceTier,
	shippingProgress,
	snapQty,
	stepQty,
	tierRanges,
} from "../../src/lib/commerce/model.ts";

// #1143: the quantity rules and the display maths. None of it prices anything: amounts pass through.
describe("snapQty (#1143)", () => {
	it("keeps a valid quantity and rounds an invalid one to the nearest multiple", () => {
		expect(snapQty(12, { multiple: 6 })).toBe(12);
		expect(snapQty(13, { multiple: 6 })).toBe(12);
		expect(snapQty(16, { multiple: 6 })).toBe(18);
	});

	it("never goes under the minimum, and the minimum itself rounds up to a multiple", () => {
		expect(snapQty(0, { min: 1 })).toBe(1);
		expect(snapQty(-5, { min: 1 })).toBe(1);
		expect(snapQty(2, { min: 10, multiple: 5 })).toBe(10);
		expect(snapQty(1, { min: 7, multiple: 6 })).toBe(12);
	});

	it("never goes over the maximum, and the maximum rounds down to a multiple", () => {
		expect(snapQty(100, { max: 20 })).toBe(20);
		expect(snapQty(100, { max: 20, multiple: 6 })).toBe(18);
	});

	it("rounds a fraction and takes anything not finite as the minimum", () => {
		expect(snapQty(2.6)).toBe(3);
		expect(snapQty(Number.NaN, { min: 2 })).toBe(2);
		expect(snapQty(Number.POSITIVE_INFINITY, { min: 2, max: 9 })).toBe(9);
	});

	it("a range with no multiple inside it is the minimum, never a loop", () => {
		expect(snapQty(5, { min: 7, max: 9, multiple: 6 })).toBe(7);
	});
});

describe("stepQty (#1143)", () => {
	it("steps by the multiple from the current quantity", () => {
		expect(stepQty(6, 1, { multiple: 6 })).toBe(12);
		expect(stepQty(12, -1, { multiple: 6, min: 6 })).toBe(6);
	});

	it("stops at the bounds instead of passing them", () => {
		expect(stepQty(1, -1, { min: 1 })).toBe(1);
		expect(stepQty(20, 1, { max: 20 })).toBe(20);
		expect(stepQty(18, 1, { max: 20, multiple: 6 })).toBe(18);
	});

	it("a quantity off the grid steps to the next multiple in that direction", () => {
		expect(stepQty(7, 1, { multiple: 6 })).toBe(12);
		expect(stepQty(7, -1, { multiple: 6, min: 6 })).toBe(6);
	});
});

const tiers: PriceTier[] = [
	{ from: 1, priceCents: 1000 },
	{ from: 10, priceCents: 900 },
	{ from: 50, priceCents: 800 },
];

describe("currentTier and tierRanges (#1143)", () => {
	it("picks the tier whose range holds the quantity", () => {
		expect([1, 9, 10, 49, 50, 500].map((q) => currentTier(tiers, q))).toEqual([0, 0, 1, 1, 2, 2]);
	});

	it("no tier below the first one, and the order of the input does not matter", () => {
		expect(currentTier(tiers, 0)).toBe(-1);
		const shuffled = [tiers[2], tiers[0], tiers[1]];
		expect(shuffled[currentTier(shuffled, 10)]).toEqual(tiers[1]);
		expect(currentTier([], 5)).toBe(-1);
	});

	it("a range ends one before the next tier and the last is open", () => {
		expect(tierRanges(tiers)).toEqual([{ from: 1, to: 9 }, { from: 10, to: 49 }, { from: 50 }]);
	});

	it("a tier that starts where the last ends is a single quantity", () => {
		expect(
			tierRanges([
				{ from: 5, priceCents: 1 },
				{ from: 6, priceCents: 1 },
			])
		).toEqual([{ from: 5, to: 5 }, { from: 6 }]);
	});
});

describe("shippingProgress (#1143)", () => {
	it("what is missing is the threshold less the subtotal, in minor units", () => {
		expect(shippingProgress(7690, 10000)).toEqual({
			remaining: 2310,
			ratio: 0.769,
			reached: false,
		});
	});

	it("at or over the threshold nothing is missing and the bar is full", () => {
		expect(shippingProgress(10000, 10000)).toEqual({ remaining: 0, ratio: 1, reached: true });
		expect(shippingProgress(12000, 10000)).toEqual({ remaining: 0, ratio: 1, reached: true });
	});

	it("a remaining amount from the server wins over the subtraction", () => {
		expect(shippingProgress(5000, 10000, 4990).remaining).toBe(4990);
		expect(shippingProgress(5000, 10000, 0).reached).toBe(true);
	});

	it("bigint amounts give a bigint remaining", () => {
		expect(shippingProgress(2500n, 10000n).remaining).toBe(7500n);
	});

	it("a threshold of 0 or less is always reached", () => {
		expect(shippingProgress(0, 0)).toEqual({ remaining: 0, ratio: 1, reached: true });
	});
});

describe("steps counted from stepFrom (#2375)", () => {
	const rules = { min: 80, multiple: 50, stepFrom: 80 };
	it("steps and snaps on min + k × step", () => {
		expect(stepQty(80, 1, rules)).toBe(130);
		expect(stepQty(130, -1, rules)).toBe(80);
		expect(snapQty(101, rules)).toBe(80);
		expect(snapQty(110, rules)).toBe(130);
		expect(snapQty(0, rules)).toBe(80);
		expect(snapQty(500, { ...rules, max: 200 })).toBe(180);
	});
});
