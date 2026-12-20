import { describe, expect, it } from "bun:test";
import {
	type AvailabilitySegment,
	availabilitySegments,
} from "../../src/lib/components/AvailabilityBar/segments.js";

// #1462: the bar's data model. Segments tile the range exactly: every instant is up, degraded,
// down or "no data", and a hole in the data is never drawn as availability.
const t = (h: number) => Date.UTC(2026, 0, 1, h);
const seg = (status: AvailabilitySegment["status"], from: number, to: number, share: number) => ({
	status,
	from: t(from),
	to: t(to),
	share,
});

describe("availabilitySegments (#1462)", () => {
	it("tiles the range with the intervals, shares summing to 100", () => {
		const out = availabilitySegments(
			[
				{ from: t(0), to: t(6), status: "up" },
				{ from: t(6), to: t(8), status: "down" },
				{ from: t(8), to: t(10), status: "degraded" },
			],
			{ from: t(0), to: t(10) }
		);
		expect(out).toEqual([seg("up", 0, 6, 60), seg("down", 6, 8, 20), seg("degraded", 8, 10, 20)]);
	});

	it("a hole between intervals, and before or after them, is a gap", () => {
		const out = availabilitySegments(
			[
				{ from: t(2), to: t(4), status: "up" },
				{ from: t(6), to: t(8), status: "up" },
			],
			{ from: t(0), to: t(10) }
		);
		expect(out.map((s) => [s.status, s.share])).toEqual([
			["gap", 20],
			["up", 20],
			["gap", 20],
			["up", 20],
			["gap", 20],
		]);
	});

	it("intervals in any order, as Date, number or ISO string", () => {
		const out = availabilitySegments(
			[
				{ from: "2026-01-01T05:00:00Z", to: new Date(t(10)), status: "down" },
				{ from: t(0), to: t(5), status: "up" },
			],
			{ from: t(0), to: t(10) }
		);
		expect(out.map((s) => s.status)).toEqual(["up", "down"]);
	});

	it("clips to the range and lets the later interval win an overlap", () => {
		const out = availabilitySegments(
			[
				{ from: t(-5), to: t(6), status: "up" },
				{ from: t(4), to: t(20), status: "down" },
			],
			{ from: t(0), to: t(10) }
		);
		expect(out).toEqual([seg("up", 0, 4, 40), seg("down", 4, 10, 60)]);
	});

	it("without a range it spans the first start to the last end", () => {
		const out = availabilitySegments([
			{ from: t(3), to: t(5), status: "up" },
			{ from: t(5), to: t(9), status: "down" },
		]);
		expect(out).toEqual([seg("up", 3, 5, (2 / 6) * 100), seg("down", 5, 9, (4 / 6) * 100)]);
	});

	it("an empty list or a range of no length has no segments, an invalid interval is skipped", () => {
		expect(availabilitySegments([])).toEqual([]);
		expect(availabilitySegments([{ from: t(1), to: t(1), status: "up" }])).toEqual([]);
		expect(
			availabilitySegments(
				[
					{ from: "nope", to: t(4), status: "up" },
					{ from: t(4), to: t(8), status: "down" },
				],
				{ from: t(0), to: t(8) }
			).map((s) => s.status)
		).toEqual(["gap", "down"]);
	});
});
