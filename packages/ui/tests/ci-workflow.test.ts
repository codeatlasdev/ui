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
function violations(workflow: Workflow): string[] {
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

// The budget counts our work, not the runner's network: the bun binary download (setup-bun) is timed by the
// setup action and taken out; `bun install` and the tests stay inside the 30 s (#1521).
describe("CI budget excludes only the toolchain download (#1521)", () => {
	const ACTIONS = join(import.meta.dir, "../../../.github/actions");
	const budget = Bun.YAML.parse(readFileSync(join(ACTIONS, "budget/action.yml"), "utf8")) as {
		runs: { steps: Step[] };
	};
	const script = budget.runs.steps.map((s) => s.run ?? "").join("\n");
	const run = (env: Record<string, string>) => {
		const p = Bun.spawnSync(["bash", "-c", script], {
			env: { PATH: process.env.PATH ?? "", ...env },
		});
		return { code: p.exitCode, out: p.stdout.toString() };
	};
	const now = () => Math.floor(Date.now() / 1000);

	it("passes 38 s of job time when 19 s of it was the toolchain download", () => {
		const r = run({ CI_JOB_START: String(now() - 38), CI_TOOLCHAIN_S: "19" });
		expect(r.code).toBe(0);
		expect(r.out).toContain("toolchain download 19s");
	});

	it("still fails a job whose own work is over 30 s", () => {
		expect(run({ CI_JOB_START: String(now() - 38) }).code).toBe(1);
		expect(run({ CI_JOB_START: String(now() - 52), CI_TOOLCHAIN_S: "19" }).code).toBe(1);
	});

	it("the setup action times exactly the setup-bun step", () => {
		const setup = Bun.YAML.parse(readFileSync(join(ACTIONS, "setup/action.yml"), "utf8")) as {
			runs: { steps: Step[] };
		};
		const steps = setup.runs.steps;
		const at = steps.findIndex((s) => s.uses?.startsWith("oven-sh/setup-bun"));
		expect(steps[at - 1]?.run).toContain("CI_TOOLCHAIN_START");
		expect(steps[at + 1]?.run).toContain("CI_TOOLCHAIN_S=");
		expect(steps[at + 1]?.run).not.toContain("install");
	});
});
