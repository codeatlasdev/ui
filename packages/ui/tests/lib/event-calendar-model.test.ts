import { describe, expect, it } from "bun:test";
import { CalendarDate } from "@internationalized/date";
import { resizeEvent, shiftEvent } from "../../src/lib/calendar/edit.js";
import {
	daysBetween,
	eachDay,
	layoutLanes,
	segmentsOn,
	slotInstant,
	stepAnchor,
	toSpan,
	viewRange,
} from "../../src/lib/calendar/model.js";
import type { CalendarEvent } from "../../src/lib/calendar/types.js";

const SP = "America/Sao_Paulo";
const d = (y: number, m: number, day: number) => new CalendarDate(y, m, day);
const ev = (over: Partial<CalendarEvent> & { id?: string }): CalendarEvent => ({
	id: "e",
	title: "E",
	start: "2026-11-30T12:00:00Z",
	...over,
});

describe("toSpan", () => {
	it("reads a timed instant in the calendar's zone, not UTC", () => {
		const s = toSpan(ev({ start: "2026-11-30T02:30:00Z", end: "2026-11-30T04:00:00Z" }), SP);
		expect(s.startDay.toString()).toBe("2026-11-29");
		expect(s.startMin).toBe(23 * 60 + 30);
		expect(s.endDay.toString()).toBe("2026-11-30");
		expect(s.endMin).toBe(60);
	});

	it("keeps an all-day string on its day in any zone", () => {
		for (const tz of [SP, "Pacific/Auckland", "UTC"]) {
			const s = toSpan(ev({ allDay: true, start: "2026-11-30" }), tz);
			expect(s.startDay.toString()).toBe("2026-11-30");
			expect(s.endDay.toString()).toBe("2026-11-30");
		}
	});

	it("ends the day before when a timed event ends at midnight", () => {
		const s = toSpan(ev({ start: "2026-11-30T20:00:00Z", end: "2026-12-01T03:00:00Z" }), SP);
		expect(s.endDay.toString()).toBe("2026-11-30");
		expect(s.endMin).toBe(1440);
	});

	it("gives a timed event without an end one hour", () => {
		const s = toSpan(ev({ start: "2026-11-30T12:00:00Z" }), "UTC");
		expect(s.endMin - s.startMin).toBe(60);
	});

	it("never lets the end come before the start", () => {
		const s = toSpan(ev({ allDay: true, start: "2026-11-30", end: "2026-11-28" }), "UTC");
		expect(s.endDay.toString()).toBe("2026-11-30");
	});
});

describe("segmentsOn", () => {
	it("cuts a timed event that crosses midnight into one segment per day", () => {
		const s = toSpan(ev({ start: "2026-11-27T22:00:00Z", end: "2026-11-29T02:00:00Z" }), "UTC");
		const at = (day: CalendarDate) => segmentsOn([s], day).map((g) => [g.startMin, g.endMin]);
		expect(at(d(2026, 11, 27))).toEqual([[1320, 1440]]);
		expect(at(d(2026, 11, 28))).toEqual([[0, 1440]]);
		expect(at(d(2026, 11, 29))).toEqual([[0, 120]]);
		expect(at(d(2026, 11, 30))).toEqual([]);
	});
});

describe("layoutLanes", () => {
	it("puts overlapping events side by side and frees the lane after the cluster", () => {
		const day = d(2026, 11, 30);
		const mk = (id: string, a: string, b: string) =>
			toSpan(ev({ id, start: `2026-11-30T${a}:00Z`, end: `2026-11-30T${b}:00Z` }), "UTC");
		const segs = segmentsOn(
			[mk("a", "09:00", "10:00"), mk("b", "09:30", "10:30"), mk("c", "11:00", "12:00")],
			day
		);
		const out = Object.fromEntries(
			layoutLanes(segs).map((p) => [p.seg.span.event.id, [p.lane, p.lanes]])
		);
		expect(out).toEqual({ a: [0, 2], b: [1, 2], c: [0, 1] });
	});
});

describe("viewRange and stepAnchor", () => {
	it("month: whole weeks around the month, from the week start", () => {
		const mon = viewRange("month", d(2026, 11, 18), 1);
		expect([mon.start.toString(), mon.end.toString()]).toEqual(["2026-10-26", "2026-12-06"]);
		const sun = viewRange("month", d(2026, 11, 18), 0);
		expect([sun.start.toString(), sun.end.toString()]).toEqual(["2026-11-01", "2026-12-05"]);
	});

	it("week, day and agenda", () => {
		const w = viewRange("week", d(2026, 11, 18), 1);
		expect([w.start.toString(), w.end.toString()]).toEqual(["2026-11-16", "2026-11-22"]);
		const day = viewRange("day", d(2026, 11, 18), 1);
		expect(day.start.toString()).toBe(day.end.toString());
		const a = viewRange("agenda", d(2026, 11, 18), 1);
		expect([a.start.toString(), a.end.toString()]).toEqual(["2026-11-01", "2026-11-30"]);
		expect(eachDay(w.start, w.end)).toHaveLength(7);
	});

	it("steps by the unit of the view and clamps the month end", () => {
		expect(stepAnchor("month", d(2026, 1, 31), 1).toString()).toBe("2026-02-28");
		expect(stepAnchor("week", d(2026, 11, 18), -1).toString()).toBe("2026-11-11");
		expect(stepAnchor("day", d(2026, 11, 30), 1).toString()).toBe("2026-12-01");
		expect(stepAnchor("agenda", d(2026, 12, 15), -1).toString()).toBe("2026-11-15");
	});
});

describe("slots and day math", () => {
	it("slotInstant is a wall-clock minute of that day in the zone", () => {
		expect(slotInstant(d(2026, 11, 30), 870, SP).toISOString()).toBe("2026-11-30T17:30:00.000Z");
		expect(slotInstant(d(2026, 11, 30), 1440, SP).toISOString()).toBe("2026-12-01T03:00:00.000Z");
	});

	it("daysBetween counts calendar days across a month", () => {
		expect(daysBetween(d(2026, 11, 28), d(2026, 12, 2))).toBe(4);
		expect(daysBetween(d(2026, 12, 2), d(2026, 11, 28))).toBe(-4);
	});
});

describe("shiftEvent", () => {
	it("moves a Date event and keeps its duration and its form", () => {
		const e = ev({
			start: new Date("2026-11-30T12:00:00Z"),
			end: new Date("2026-11-30T13:30:00Z"),
		});
		const t = shiftEvent(e, "UTC", 1, 90);
		expect(t.start).toEqual(new Date("2026-12-01T13:30:00Z"));
		expect(t.end).toEqual(new Date("2026-12-01T15:00:00Z"));
	});

	it("gives ISO strings back for string events", () => {
		const t = shiftEvent(
			ev({ start: "2026-11-30T12:00:00Z", end: "2026-11-30T13:00:00Z" }),
			"UTC",
			2,
			0
		);
		expect(t).toEqual({ start: "2026-12-02T12:00:00.000Z", end: "2026-12-02T13:00:00.000Z" });
	});

	it("keeps the wall clock across a DST change when moving by days", () => {
		const t = shiftEvent(
			ev({ start: "2026-10-31T14:00:00Z", end: "2026-10-31T15:00:00Z" }),
			"America/New_York",
			1,
			0
		);
		expect(t.start).toBe("2026-11-01T15:00:00.000Z"); // 10:00 EDT then 10:00 EST
	});

	it("moves an all-day event by whole days as day strings", () => {
		const t = shiftEvent(ev({ allDay: true, start: "2026-11-30", end: "2026-12-02" }), SP, -3, 120);
		expect(t).toEqual({ start: "2026-11-27", end: "2026-11-29" });
	});
});

describe("resizeEvent", () => {
	it("moves the end and leaves the start", () => {
		const e = ev({ start: "2026-11-30T12:00:00Z", end: "2026-11-30T13:00:00Z" });
		expect(resizeEvent(e, "UTC", 30)).toEqual({ start: e.start, end: "2026-11-30T13:30:00.000Z" });
	});

	it("never shrinks below the minimum duration", () => {
		const e = ev({ start: "2026-11-30T12:00:00Z", end: "2026-11-30T13:00:00Z" });
		expect(resizeEvent(e, "UTC", -600)?.end).toBe("2026-11-30T12:15:00.000Z");
	});

	it("does not resize an all-day event", () => {
		expect(resizeEvent(ev({ allDay: true, start: "2026-11-30" }), "UTC", 30)).toBeUndefined();
	});
});
