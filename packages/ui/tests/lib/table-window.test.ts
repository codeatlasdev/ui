import { describe, expect, it } from "bun:test";
import { FALLBACK_VIEWPORT, windowRange } from "../../src/lib/components/DataTable/table-window.js";

const at = (o: Partial<Parameters<typeof windowRange>[0]>) =>
	windowRange({ scrollTop: 0, viewport: 400, rowHeight: 40, count: 1000, overscan: 2, ...o });

describe("windowRange", () => {
	it("starts at the top with the visible rows plus the overscan below", () => {
		expect(at({})).toEqual({ start: 0, end: 12 });
	});

	it("follows the scroll position, keeping the overscan on both sides", () => {
		expect(at({ scrollTop: 4000 })).toEqual({ start: 98, end: 112 });
	});

	it("counts a row that is only partly in view", () => {
		expect(at({ scrollTop: 20, overscan: 0 })).toEqual({ start: 0, end: 11 });
	});

	it("never goes past the last row, even scrolled beyond it", () => {
		expect(at({ scrollTop: 39_900 })).toEqual({ start: 995, end: 1000 });
		expect(at({ scrollTop: 90_000 }).end).toBe(1000);
	});

	it("is empty without rows", () => {
		expect(at({ count: 0 })).toEqual({ start: 0, end: 0 });
	});

	it("renders a screenful of rows before the region is measured", () => {
		expect(at({ viewport: 0, overscan: 0 }).end).toBe(Math.ceil(FALLBACK_VIEWPORT / 40));
	});

	it("keeps a start that is never past the end for a short list", () => {
		expect(at({ count: 3, scrollTop: 400 })).toEqual({ start: 3, end: 3 });
	});
});
