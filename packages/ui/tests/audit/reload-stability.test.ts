import { describe, expect, it } from "bun:test";
import { judgeReload } from "../../src/lib/testing/reload-stability.ts";

// #974: the verdict of a reload. The frames and the shift are measured in a browser (reload-stability.e2e.ts);
// what decides is this, and it must not drift.

describe("judgeReload", () => {
	it("passes a quiet reload", () => {
		expect(judgeReload({ cls: 0, changes: [] })).toEqual([]);
		expect(judgeReload({ cls: 0.1, changes: [0.005, 0] })).toEqual([]);
	});

	it("fails a frame that changes more than 0.5% of the pixels and names it", () => {
		const f = judgeReload({ cls: 0, changes: [0.001, 0.0051] });
		expect(f).toHaveLength(1);
		expect(f[0]).toContain("frame 3");
		expect(f[0]).toContain("0.51%");
	});

	it("fails a layout shift above 0.1", () => {
		expect(judgeReload({ cls: 0.101, changes: [] })[0]).toContain("layout shift 0.101");
	});

	it("takes the limits as options", () => {
		expect(
			judgeReload({ cls: 0.2, changes: [0.02] }, { maxCls: 0.3, maxFrameChange: 0.05 })
		).toEqual([]);
		expect(judgeReload({ cls: 0, changes: [0.0001] }, { maxFrameChange: 0 })).toHaveLength(1);
	});
});
