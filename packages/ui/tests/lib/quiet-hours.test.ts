import { describe, expect, it } from "bun:test";
import { isQuietAt, quietHours } from "../../src/lib/utils/quiet-hours.ts";

// #1161: a quiet range is two clock times; 22:00 to 07:00 is one range that crosses midnight.
describe("quietHours (#1161)", () => {
	it("accepts 22:00 to 07:00 and marks it as crossing midnight", () => {
		expect(quietHours("22:00", "07:00")).toEqual({
			start: "22:00",
			end: "07:00",
			crossesMidnight: true,
		});
	});

	it("a same-day range does not cross midnight", () => {
		expect(quietHours("09:00", "17:30")).toEqual({
			start: "09:00",
			end: "17:30",
			crossesMidnight: false,
		});
	});

	it("refuses an empty range and bad clock times", () => {
		expect(quietHours("07:00", "07:00")).toBeNull();
		expect(quietHours("25:00", "07:00")).toBeNull();
		expect(quietHours("22:00", "7:00")).toBeNull();
		expect(quietHours("", "")).toBeNull();
	});
});

describe("isQuietAt (#1161)", () => {
	const night = { start: "22:00", end: "07:00", crossesMidnight: true };
	const day = { start: "09:00", end: "17:00", crossesMidnight: false };

	it("a crossing range is quiet late at night and early in the morning", () => {
		for (const at of ["22:00", "23:59", "00:00", "03:15", "06:59"])
			expect(isQuietAt(night, at)).toBe(true);
		for (const at of ["07:00", "12:00", "21:59"]) expect(isQuietAt(night, at)).toBe(false);
	});

	it("a same-day range is quiet from the start up to, not including, the end", () => {
		for (const at of ["09:00", "12:00", "16:59"]) expect(isQuietAt(day, at)).toBe(true);
		for (const at of ["08:59", "17:00", "23:00"]) expect(isQuietAt(day, at)).toBe(false);
	});
});
