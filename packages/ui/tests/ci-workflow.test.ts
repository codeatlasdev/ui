import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// CI is the fast gate (#1354): every job finishes its work in 30 s, so no job may start a browser, build the package or
// run the full `validate` (those belong to the land gate and the release), and every job ends with the budget step.
const CI = join(import.meta.dir, "../../../.github/workflows/ci.yml");

type Step = { uses?: string; run?: string; with?: Record<string, unknown> };
type Job = { "timeout-minutes"?: number; steps?: Step[] };
type Workflow = { jobs: Record<string, Job> };

/** Commands that cost minutes or need a browser: never in a CI job. */
const SLOW = [
	/playwright/i,
	/\bvitest\b/,
	/test:(browser|changed|full|e2e|routes|vrt|a11y|fixtures)\b/,
	/\bbuild(:pkg)?\b/,
	/\bvalidate\b/,
	/\blighthouse\b/,
];

/** Every way a job breaks the fast-gate contract, as `job: reason`. */
export function violations(workflow: Workflow): string[] {
	const out: string[] = [];
	for (const [name, job] of Object.entries(workflow.jobs)) {
		const steps = job.steps ?? [];
		if ((job["timeout-minutes"] ?? 360) > 5) out.push(`${name}: timeout-minutes above 5`);
		for (const step of steps) {
			const cmd = step.run ?? "";
			for (const re of SLOW) if (re.test(cmd)) out.push(`${name}: runs ${re} (${cmd.trim()})`);
			if (step.with && "browsers" in step.with) out.push(`${name}: installs browsers`);
		}
		const start = steps.findIndex((s) => s.run?.includes("CI_JOB_START="));
		if (start === -1) out.push(`${name}: never sets CI_JOB_START`);
		if (steps.at(-1)?.uses !== "./.github/actions/budget")
			out.push(`${name}: last step is not ./.github/actions/budget`);
	}
	return out;
}

describe("CI workflow stays the 30-second gate (#1354)", () => {
	const workflow = Bun.YAML.parse(readFileSync(CI, "utf8")) as Workflow;

	it("no job starts a browser, builds the package or skips its budget", () => {
		expect(violations(workflow)).toEqual([]);
	});

	it("reports a job that would bring the slow gate back", () => {
		const slow: Workflow = {
			jobs: {
				e2e: {
					"timeout-minutes": 15,
					steps: [
						{ uses: "./.github/actions/setup", with: { browsers: "chromium" } },
						{ run: "bun run build:pkg && bun run test:browser" },
					],
				},
			},
		};
		expect(violations(slow)).toEqual([
			"e2e: timeout-minutes above 5",
			"e2e: installs browsers",
			"e2e: runs /test:(browser|changed|full|e2e|routes|vrt|a11y|fixtures)\\b/ (bun run build:pkg && bun run test:browser)",
			"e2e: runs /\\bbuild(:pkg)?\\b/ (bun run build:pkg && bun run test:browser)",
			"e2e: never sets CI_JOB_START",
			"e2e: last step is not ./.github/actions/budget",
		]);
	});
});
