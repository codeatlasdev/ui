import { describe, expect, it } from "bun:test";
import {
	aheadBand,
	alignTop,
	indexAt,
	layoutOffsets,
	measuresAhead,
} from "../../src/lib/components/VirtualList/geometry.ts";

describe("VirtualList measureAhead band (#1833)", () => {
	// 100 rows of 50 px, no header; a 300 px viewport scrolled to 1000 shows rows 20 to 26.
	const rows = layoutOffsets(100, () => 50, 0);

	it("counts viewport heights for a number, as before", () => {
		expect(aheadBand(2, 1000, 300, rows)).toEqual([8, 38]);
	});

	it("counts rows or pixels when asked, clamped to the list", () => {
		expect(aheadBand({ rows: 5 }, 1000, 300, rows)).toEqual([15, 31]);
		expect(aheadBand({ px: 500 }, 1000, 300, rows)).toEqual([10, 36]);
		expect(aheadBand({ rows: 500 }, 1000, 300, rows)).toEqual([0, 99]);
		expect(aheadBand({ px: 9000 }, 0, 300, rows)).toEqual([0, 99]);
	});

	it("is off at zero in every unit", () => {
		expect([0, { rows: 0 }, { px: 0 }, 3, { rows: 1 }, { px: 1 }].map(measuresAhead)).toEqual([
			false,
			false,
			false,
			true,
			true,
			true,
		]);
	});
});

describe("VirtualList geometry", () => {
	const offsets = layoutOffsets(3, (i) => [10, 20, 30][i], 60);

	it("lays rows out after the header and ends at the content height", () => {
		expect(offsets).toEqual([60, 70, 90, 120]);
	});

	it("finds the row under a position, clamped to the first and last row", () => {
		expect([0, 60, 69.9, 70, 119, 500].map((y) => indexAt(y, offsets))).toEqual([0, 0, 0, 1, 2, 2]);
	});

	it("aligns a row in the viewport, keeping room above it at the start", () => {
		// Row at 400, 50 tall, viewport 200 scrolled to 300, 24 px kept above.
		expect(alignTop(400, 50, 200, 300, 24, "start")).toBe(376);
		expect(alignTop(400, 50, 200, 300, 24, "center")).toBe(325);
		expect(alignTop(400, 50, 200, 300, 24, "end")).toBe(250);
		expect(alignTop(400, 50, 200, 300, 24, "nearest")).toBe(300); // already in view: stay
		expect(alignTop(400, 50, 200, 100, 24, "nearest")).toBe(250); // below: least movement down
		expect(alignTop(400, 50, 200, 450, 24, "nearest")).toBe(376); // above: to its start
	});
});
