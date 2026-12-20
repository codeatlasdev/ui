import { describe, expect, it } from "bun:test";
import { candleRows, funnelRows, sankeyNodes, treemapLeaves } from "../../src/lib/charts/shapes.js";
import { sparkGaps, sparkStatus } from "../../src/lib/utils/spark.js";

// #776: the text alternative of each canvas chart is derived from the same data as the picture, so
// these shapes are what a screen reader gets. They must not drift from what the chart draws.
describe("funnelRows (#776)", () => {
	it("share is the stage's value over the first stage, rounded to a whole percent", () => {
		expect(
			funnelRows([
				{ name: "Visits", value: 1000 },
				{ name: "Signups", value: 667 },
				{ name: "Paid", value: 50 },
			])
		).toEqual([
			{ name: "Visits", value: 1000, share: 100 },
			{ name: "Signups", value: 667, share: 67 },
			{ name: "Paid", value: 50, share: 5 },
		]);
	});

	it("a funnel that starts at zero has zero shares, not NaN", () => {
		expect(
			funnelRows([
				{ name: "A", value: 0 },
				{ name: "B", value: 0 },
			]).map((r) => r.share)
		).toEqual([0, 0]);
	});
});

describe("treemapLeaves (#776)", () => {
	const tree = [
		{
			name: "Cloud",
			children: [
				{ name: "AWS", value: 30 },
				{ name: "GCP", value: 10 },
			],
		},
		{ name: "SaaS", value: 60 },
	];

	it("lists leaves with their path and share of the whole", () => {
		expect(treemapLeaves(tree)).toEqual([
			{ path: "Cloud / AWS", value: 30, share: 30 },
			{ path: "Cloud / GCP", value: 10, share: 10 },
			{ path: "SaaS", value: 60, share: 60 },
		]);
	});

	it("a parent's own value is ignored: it is worth its children", () => {
		const rows = treemapLeaves([{ name: "P", value: 999, children: [{ name: "c", value: 5 }] }]);
		expect(rows).toEqual([{ path: "P / c", value: 5, share: 100 }]);
	});

	it("a node without a value counts as zero", () => {
		expect(treemapLeaves([{ name: "x" }, { name: "y", value: 4 }]).map((r) => r.value)).toEqual([
			0, 4,
		]);
	});
});

describe("sankeyNodes (#776)", () => {
	it("nodes are the names in order of first appearance, sources before targets", () => {
		expect(
			sankeyNodes([
				{ source: "Ads", target: "Site", value: 5 },
				{ source: "Organic", target: "Site", value: 3 },
				{ source: "Site", target: "Cart", value: 4 },
			])
		).toEqual(["Ads", "Site", "Organic", "Cart"]);
	});
});

describe("candleRows (#776)", () => {
	it("change is close minus open and up means close at or above open", () => {
		const rows = candleRows([
			{ label: "Mon", open: 10, high: 14, low: 9, close: 13 },
			{ label: "Tue", open: 13, high: 13, low: 8, close: 9 },
			{ label: "Wed", open: 9, high: 10, low: 9, close: 9 },
		]);
		expect(rows).toEqual([
			{ label: "Mon", change: 3, up: true },
			{ label: "Tue", change: -4, up: false },
			{ label: "Wed", change: 0, up: true },
		]);
	});
});

// #1462: a sparkline with gaps keeps the hole where a value is missing (a null, a NaN) instead of
// joining its neighbours, and a point with no neighbour is drawn as a dot, because a line cannot.
describe("sparkGaps (#1462)", () => {
	it("a missing value is a gap: null stays null, NaN and Infinity become null", () => {
		expect(sparkGaps([1, null, Number.NaN, 4, Number.POSITIVE_INFINITY]).values).toEqual([
			1,
			null,
			null,
			4,
			null,
		]);
	});

	it("a point between two gaps (or at an end beside one) is isolated; a run of two is not", () => {
		expect(sparkGaps([1, null, 3, null, 5, 6, null]).isolated).toEqual([
			true,
			false,
			true,
			false,
			false,
			false,
			false,
		]);
		expect(sparkGaps([1, 2, 3]).isolated).toEqual([false, false, false]);
		expect(sparkGaps([7]).isolated).toEqual([true]);
	});

	it("counts only the values that are there, so a mostly empty series is 'no data yet'", () => {
		expect(sparkGaps([1, null, null, null, 2]).count).toBe(2);
		expect(sparkGaps([]).count).toBe(0);
	});
});

// #1796: "no data yet" is a property of the data (how many values are there), never of the values. An idle
// service's CPU is 0% at every sample: that flat line is the measurement, and the placeholder said the opposite.
describe("sparkStatus (#1796)", () => {
	const status = (data: (number | null)[], minPoints: number, loading?: boolean) =>
		sparkStatus(sparkGaps(data), minPoints, loading);

	it("a series of zeros is data: it draws", () => {
		expect(status(Array(40).fill(0), 4)).toBe("ready");
	});

	it("no values, or only gaps, is 'no data yet'", () => {
		expect(status([], 4)).toBe("empty");
		expect(status([null, null, null, null], 4)).toBe("empty");
	});

	it("fewer values than minPoints is 'no data yet'; minPoints={0} draws whatever is there", () => {
		expect(status([3, null, 5, 8], 4)).toBe("empty");
		expect(status([3, 5], 0)).toBe("ready");
	});

	it("loading wins over both", () => {
		expect(status([1, 2, 3, 4], 4, true)).toBe("loading");
	});
});
