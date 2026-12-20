import { describe, expect, it } from "bun:test";
import { alignTop, indexAt, layoutOffsets } from "../../src/lib/components/VirtualList/geometry.ts";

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
