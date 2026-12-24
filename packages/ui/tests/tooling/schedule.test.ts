import { describe, expect, it } from "bun:test";
import { runSteps } from "../../../../scripts/workflow/schedule.ts";

const steps = [
	{ name: "lint" },
	{ name: "build" },
	{ name: "tests", needs: "build" },
	{ name: "size", needs: "build" },
];

async function trace(cap: number, failing?: string) {
	const log: string[] = [];
	let running = 0;
	let most = 0;
	const skipped = await runSteps(steps, cap, async (s) => {
		most = Math.max(most, ++running);
		log.push(`start ${s.name}`);
		// The build ends after everything started with it: a turn of the event loop for each, no clock.
		for (let i = 0; i < (s.name === "build" ? 3 : 1); i++) await Bun.sleep(0);
		log.push(`end ${s.name}`);
		running--;
		return s.name !== failing;
	});
	return { log, most, skipped };
}

describe("steps side by side", () => {
	it("starts what needs the build only after it ended, never more than the cap", async () => {
		const { log, most } = await trace(2);
		expect(log.slice(0, 2)).toEqual(["start lint", "start build"]);
		expect(log.indexOf("start tests")).toBeGreaterThan(log.indexOf("end build"));
		expect(most).toBe(2);
	});

	it("does not run what needs a step that failed", async () => {
		const { log, skipped } = await trace(4, "build");
		expect(skipped).toEqual(["tests", "size"]);
		expect(log).not.toContain("start tests");
	});
});
