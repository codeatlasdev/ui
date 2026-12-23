import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cpuCap, gateSteps } from "../../../../scripts/lib/cpu-cap.ts";

/** #632: the tooling's workers are one number. */
describe("cpuCap", () => {
	it("is a quarter of the cores, at least 2, and reads CA_CPU_CAP", () => {
		expect(cpuCap({}, 12)).toBe(3);
		expect(cpuCap({}, 4)).toBe(2);
		expect(cpuCap({ CA_CPU_CAP: "5" }, 12)).toBe(5);
	});
	it("ignores nonsense and never exceeds the machine", () => {
		for (const v of ["", "0", "-2", "abc", "2.5"]) expect(cpuCap({ CA_CPU_CAP: v }, 12)).toBe(3);
		expect(cpuCap({ CA_CPU_CAP: "64" }, 8)).toBe(8);
	});
});

describe("gateSteps (#2532)", () => {
	it("runs every step at once on a GitHub runner only", () => {
		expect(gateSteps(12, { GITHUB_ACTIONS: "true", CI: "true" })).toBe(12);
		expect(gateSteps(12, {})).toBe(4);
	});
	it("does not take a coding agent's shell for a runner: it sets CI too", () => {
		expect(gateSteps(12, { CI: "true" })).toBe(4);
	});
	it("never starts more steps than there are", () => {
		expect(gateSteps(1, {})).toBe(1);
	});
});

// Nothing keeps its own worker count: every tool reads cpuCap().
describe("no tool keeps its own worker count", () => {
	const read = (p: string) => readFileSync(join(import.meta.dir, "../../../..", p), "utf8");
	it("the card renderer derives from scripts/lib/cpu-cap.ts", () => {
		for (const f of ["site/scripts/og-integration.ts"]) expect(read(f), f).toContain("cpu-cap");
		expect(read("site/scripts/og-integration.ts")).not.toMatch(/CARD_WORKERS\s*=\s*4/);
	});
});
