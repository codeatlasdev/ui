import { describe, expect, it } from "bun:test";
import { judge } from "../../../../scripts/deps/advisories.ts";
import saved from "../fixtures/bun-audit.json";

// #2814: `bun audit --json` as saved from a real run, judged with no network.
const HIGH = "GHSA-42h4-gpjh-8xhf";
const accept = (expires: string) => [{ id: HIGH, reason: "build time only", expires }];
const today = "2026-12-24";

describe("the dependency audit", () => {
	it("fails on a new high advisory and only lists a moderate one", () => {
		const { failed, listed } = judge(saved, [], today);
		expect(failed.map((f) => f.id)).toEqual([HIGH]);
		expect(listed.map((f) => f.severity)).toEqual(["moderate"]);
	});

	it("passes an accepted one until its date", () => {
		expect(judge(saved, accept("2027-03-01"), today).failed).toEqual([]);
		expect(judge(saved, accept(today), today).failed).toEqual([]);
	});

	it("fails an expired acceptance", () => {
		expect(judge(saved, accept("2026-12-23"), today).failed).toEqual([
			expect.objectContaining({ id: HIGH, why: "accepted until 2026-12-23" }),
		]);
	});
});
