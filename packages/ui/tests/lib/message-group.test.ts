import { describe, expect, it } from "bun:test";
import { groupMessages } from "../../src/lib/components/Chat/message-group.js";

type M = { by: string; at: string };
const min = (n: number) => new Date(2026, 10, 30, 9, n).toISOString();
const opts = { author: (m: M) => m.by, time: (m: M) => m.at };
const run = (msgs: M[], o: Partial<Parameters<typeof groupMessages<M>>[1]> = {}) =>
	groupMessages(msgs, { ...opts, ...o }).map(
		(g) => `${g.grouped}${g.compact ? "+c" : ""}${g.dayStart ? "+d" : ""}`
	);

describe("groupMessages (#667)", () => {
	it("an empty list gives nothing", () => {
		expect(run([])).toEqual([]);
	});

	it("one message is single, compact never, and starts its day", () => {
		expect(run([{ by: "a", at: min(0) }])).toEqual(["single+d"]);
	});

	it("one author inside the gap runs first, middle, last; compact from the second", () => {
		const m = [0, 2, 4, 6].map((n) => ({ by: "a", at: min(n) }));
		expect(run(m)).toEqual(["first+d", "middle+c", "middle+c", "last+c"]);
	});

	it("a change of author breaks the run", () => {
		expect(
			run([
				{ by: "a", at: min(0) },
				{ by: "b", at: min(1) },
				{ by: "b", at: min(2) },
			])
		).toEqual(["single+d", "first", "last+c"]);
	});

	it("a silence longer than the gap breaks the run, and exactly the gap does not", () => {
		const gap = [
			{ by: "a", at: min(0) },
			{ by: "a", at: min(7) },
			{ by: "a", at: min(15) },
		];
		expect(run(gap)).toEqual(["first+d", "last+c", "single"]);
		expect(run(gap, { gap: 60_000 })).toEqual(["single+d", "single", "single"]);
	});

	it("a new day breaks the run even for the same author within the gap", () => {
		const m = [
			{ by: "a", at: new Date(2026, 10, 30, 23, 58).toISOString() },
			{ by: "a", at: new Date(2026, 11, 1, 0, 1).toISOString() },
		];
		expect(run(m)).toEqual(["single+d", "single+d"]);
	});

	it("takes epoch milliseconds and Dates, and a custom sameDay", () => {
		const t0 = new Date(2026, 10, 30, 9, 0).getTime();
		const m = [
			{ by: "a", at: t0 as never },
			{ by: "a", at: new Date(t0 + 60_000) as never },
		];
		expect(run(m)).toEqual(["first+d", "last+c"]);
		expect(run(m, { sameDay: () => false })).toEqual(["single+d", "single+d"]);
	});

	it("keeps each item with its flags, in order", () => {
		const m = [
			{ by: "a", at: min(0) },
			{ by: "a", at: min(1) },
		];
		const g = groupMessages(m, opts);
		expect(g.map((x) => x.item)).toEqual(m);
	});
});
