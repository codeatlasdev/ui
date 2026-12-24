import { afterEach, describe, expect, it } from "bun:test";
import { shiftFindings } from "../../src/lib/testing/detectors/shift-findings.ts";
import type { ShiftLog } from "../../src/lib/testing/detectors/shifts.ts";

const g = globalThis as unknown as {
	window?: { __caShifts?: ShiftLog; __caSel?: unknown };
	requestAnimationFrame?: (fn: () => void) => unknown;
};
const before = { window: g.window, raf: g.requestAnimationFrame };
afterEach(() => {
	g.window = before.window;
	g.requestAnimationFrame = before.raf;
});

const limits = { clsWarn: 0.02, clsError: 0.1 };
const run = <R>(fn: () => R) => Promise.resolve(fn());

/** A page whose shift is recorded on the second frame after `load`, as the browsers do (#2762). */
function page(shifts: boolean, frames: boolean) {
	const log: ShiftLog = { total: 0, entries: [], native: true };
	g.window = { __caShifts: log, __caSel: () => "article" };
	let n = 0;
	g.requestAnimationFrame = (fn) => {
		if (!frames) return 0;
		return setTimeout(() => {
			if (++n === 1 && shifts) {
				log.total = 0.3;
				log.entries.push({ value: 0.3 });
			}
			fn();
		}, 0);
	};
}

describe("cls reads the log after the page drew (#2762)", () => {
	it("finds a shift recorded on the frame after the read starts", async () => {
		page(true, true);
		expect((await shiftFindings(run, limits)).map((f) => f.detector)).toEqual(["cls"]);
	});

	it("finds nothing on a page that does not shift", async () => {
		page(false, true);
		expect(await shiftFindings(run, limits)).toEqual([]);
	});

	it("does not hang on a page that draws no frames", async () => {
		page(true, false);
		expect(await shiftFindings(run, limits)).toEqual([]);
	});
});
