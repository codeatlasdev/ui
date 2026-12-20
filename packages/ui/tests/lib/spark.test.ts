import { describe, expect, it } from "bun:test";
import { trendShape } from "../../src/lib/utils/spark.ts";

// #1889: a KPI trend as one SVG, no ECharts. The plot is `width` x 100; values sit between 4 and 96 so the stroke
// is never cut; the scale includes 0, as the ECharts Sparkline's value axis does.
describe("trendShape (#1889)", () => {
	it("breaks the line at a gap and keeps a lone value as a dot", () => {
		const s = trendShape([0, 1, null, 3], "line");
		expect(s.width).toBe(3);
		expect(s.line).toBe("M0 96L1 65.33");
		expect(s.area).toBe("M0 100L0 96L1 65.33L1 100Z");
		expect(s.dots).toEqual([{ x: 3, y: 4 }]);
	});

	it("draws an all-zero series as a flat line at the bottom, not as no data", () => {
		expect(trendShape([0, 0, 0], "line").line).toBe("M0 96L1 96L2 96");
	});

	it("honours min and max, clamping what falls outside", () => {
		expect(trendShape([5, 15], "line", { min: 5, max: 10 }).line).toBe("M0 96L1 4");
	});

	it("bars stand on zero, one slot per value, none for a gap", () => {
		const s = trendShape([2, null, 4], "bar");
		expect(s.width).toBe(3);
		expect(s.bars).toEqual([
			{ x: 0.2, y: 50, height: 46 },
			{ x: 2.2, y: 4, height: 92 },
		]);
	});
});
