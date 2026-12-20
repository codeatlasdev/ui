import { describe, expect, it } from "bun:test";
import {
	bestFit,
	parseAspect,
	spotlightLayout,
	stableOrder,
	visibleCount,
} from "../../src/lib/room/layout.js";

// #668: the best-fit grid of a voice/video room, as a pure function.
const AREAS = [
	{ width: 1280, height: 720 },
	{ width: 1920, height: 1080 },
	{ width: 390, height: 700 },
	{ width: 700, height: 390 },
	{ width: 1000, height: 300 },
	{ width: 320, height: 568 },
];
const GAP = 8;

/** Independent oracle: the widest tile any column count allows. */
function widest(n: number, a: { width: number; height: number }, aspect: number, gap: number) {
	let best = 0;
	for (let cols = 1; cols <= n; cols++) {
		const rows = Math.ceil(n / cols);
		const w = Math.min(
			(a.width - gap * (cols - 1)) / cols,
			((a.height - gap * (rows - 1)) / rows) * aspect
		);
		best = Math.max(best, w);
	}
	return best;
}

describe("parseAspect (#668)", () => {
	it("reads ratios, numbers and falls back to 16/9", () => {
		expect(parseAspect("16/9")).toBeCloseTo(16 / 9, 6);
		expect(parseAspect("1/1")).toBe(1);
		expect(parseAspect(4 / 3)).toBeCloseTo(4 / 3, 6);
		expect(parseAspect("nonsense")).toBeCloseTo(16 / 9, 6);
		expect(parseAspect("3/0")).toBeCloseTo(16 / 9, 6);
	});
});

describe("bestFit (#668)", () => {
	for (const aspect of [16 / 9, 1]) {
		for (const area of AREAS) {
			it(`fills ${area.width}x${area.height} at ${aspect.toFixed(2)} for 1..25 tiles`, () => {
				for (let n = 1; n <= 25; n++) {
					const f = bestFit(n, area, { aspect, gap: GAP });
					expect(f.cols * f.rows).toBeGreaterThanOrEqual(n);
					expect(f.cols * f.width + GAP * (f.cols - 1)).toBeLessThanOrEqual(area.width);
					expect(f.rows * f.height + GAP * (f.rows - 1)).toBeLessThanOrEqual(area.height);
					expect(Math.abs(f.width / f.height - aspect)).toBeLessThan(0.05);
					expect(f.width).toBeGreaterThanOrEqual(Math.floor(widest(n, area, aspect, GAP)) - 1);
					expect(Number.isInteger(f.width) && Number.isInteger(f.height)).toBe(true);
				}
			});
		}
	}

	it("puts one tile as large as the area allows", () => {
		expect(bestFit(1, { width: 1280, height: 720 }, { aspect: 16 / 9 })).toMatchObject({
			cols: 1,
			rows: 1,
			width: 1280,
			height: 720,
		});
	});

	it("never leaves an empty row", () => {
		for (let n = 1; n <= 25; n++) {
			const f = bestFit(n, { width: 1280, height: 720 }, { aspect: 16 / 9, gap: GAP });
			expect(f.rows).toBe(Math.ceil(n / f.cols));
		}
	});

	it("returns an empty fit for no tiles or no room", () => {
		expect(bestFit(0, AREAS[0], {})).toMatchObject({ cols: 0, rows: 0, width: 0, height: 0 });
		expect(bestFit(4, { width: 0, height: 0 }, {})).toMatchObject({ width: 0, height: 0 });
	});
});

describe("visibleCount (#668)", () => {
	const area = { width: 1280, height: 720 };
	it("shows every tile while each stays at least minTileWidth wide", () => {
		expect(visibleCount(6, area, { minTileWidth: 160 })).toBe(6);
	});

	it("drops tiles that would be narrower than minTileWidth", () => {
		const n = visibleCount(25, { width: 640, height: 360 }, { minTileWidth: 200, gap: GAP });
		expect(n).toBeGreaterThan(0);
		expect(n).toBeLessThan(25);
		expect(bestFit(n, { width: 640, height: 360 }, { gap: GAP }).width).toBeGreaterThanOrEqual(200);
		expect(bestFit(n + 1, { width: 640, height: 360 }, { gap: GAP }).width).toBeLessThan(200);
	});

	it("honours maxTiles and always keeps one tile", () => {
		expect(visibleCount(12, area, { maxTiles: 4 })).toBe(4);
		expect(visibleCount(3, { width: 100, height: 60 }, { minTileWidth: 500 })).toBe(1);
		expect(visibleCount(0, area, {})).toBe(0);
	});
});

describe("stableOrder (#668)", () => {
	it("keeps the previous positions and appends new keys", () => {
		expect(stableOrder(["a", "b", "c"], ["c", "d", "a", "b"])).toEqual(["a", "b", "c", "d"]);
	});

	it("drops keys that left", () => {
		expect(stableOrder(["a", "b", "c"], ["c", "a"])).toEqual(["a", "c"]);
	});
});

describe("spotlightLayout (#668)", () => {
	const area = { width: 1280, height: 720 };
	it("keeps main and strip inside the area, strip below by default", () => {
		const s = spotlightLayout(area, { aspect: 16 / 9, gap: GAP });
		expect(s.main.height + GAP + s.strip.height).toBeLessThanOrEqual(area.height);
		expect(s.main.width).toBeLessThanOrEqual(area.width);
		expect(s.main.width / s.main.height).toBeCloseTo(16 / 9, 1);
		expect(s.strip.width / s.strip.height).toBeCloseTo(16 / 9, 1);
		expect(s.main.height).toBeGreaterThan(s.strip.height * 2);
	});

	it("puts the strip beside the main tile for side 'end'", () => {
		const s = spotlightLayout(area, { aspect: 16 / 9, gap: GAP, side: "end" });
		expect(s.main.width + GAP + s.strip.width).toBeLessThanOrEqual(area.width);
		expect(s.main.height).toBeLessThanOrEqual(area.height);
		expect(s.strip.width / s.strip.height).toBeCloseTo(16 / 9, 1);
	});
});
