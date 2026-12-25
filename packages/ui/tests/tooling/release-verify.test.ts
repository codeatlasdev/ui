import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PARTS, stepsOf } from "../../../../scripts/workflow/validate-steps.ts";

// The release verifies on several runners (#2892). A part nobody runs would publish unchecked code.
type Job = {
	needs?: string | string[];
	strategy?: { matrix?: { part?: string[] } };
	steps?: { run?: string }[];
};
const workflow = Bun.YAML.parse(
	readFileSync(join(import.meta.dir, "../../../../.github/workflows/release.yml"), "utf8")
) as { jobs: Record<string, Job> };

/** The parts of validate each job runs. */
const partsOf = (job: Job) =>
	(job.steps ?? []).flatMap(({ run = "" }) => {
		if (!run.includes("validate.ts")) return [];
		if (run.includes("--part=${{ matrix.part }}")) return job.strategy?.matrix?.part ?? [];
		return [/--part=(\S+)/.exec(run)?.[1] ?? "all"];
	});

describe("the release checks what the land gate checks", () => {
	it("runs every part of validate once, and publishes only after all of them", () => {
		const verifying = Object.entries(workflow.jobs).filter(([, job]) => partsOf(job).length);
		expect(verifying.flatMap(([, job]) => partsOf(job)).sort()).toEqual([...PARTS].sort());
		expect([workflow.jobs.publish?.needs].flat()).toEqual(verifying.map(([name]) => name));
	});

	it("leaves no step out of the parts", () => {
		const all = stepsOf().map((s) => s.name);
		expect([...new Set(PARTS.flatMap((p) => stepsOf(p).map((s) => s.name)))].sort()).toEqual(
			all.sort()
		);
	});

	it("builds the package in every part that reads it", () => {
		for (const part of PARTS) {
			const names = stepsOf(part).map((s) => s.name);
			for (const step of stepsOf(part)) if (step.needs) expect(names).toContain(step.needs);
		}
	});
});
