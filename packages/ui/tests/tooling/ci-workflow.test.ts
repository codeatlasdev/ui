import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// CI is the fast gate (#1354): every job finishes its work in 30 s, so no job may start a browser, build the package or
// run the full `validate` (those belong to the land gate and the release), and every job ends with the budget step.
const CI = join(import.meta.dir, "../../../../.github/workflows/ci.yml");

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

	// svelte-check took 11-17 s of a job whose lints and install took the rest: the job sat at 19-33 s against 30 s and
	// went red on the same code (#1742). The type check is the slowest step, so it runs in a job of its own.
	it("runs the type check in a job of its own, beside the lints", () => {
		const commands = (job: Job) =>
			(job.steps ?? []).map((s) => s.run ?? "").filter((r) => r.startsWith("bun "));
		const typed = Object.values(workflow.jobs).filter((j) =>
			commands(j).some((r) => /^bun run check\b/.test(r))
		);
		expect(typed.map(commands)).toEqual([["bun run check"]]);
	});
});

const ACTIONS = join(import.meta.dir, "../../../../.github/actions");
const budget = Bun.YAML.parse(readFileSync(join(ACTIONS, "budget/action.yml"), "utf8")) as {
	runs: { steps: Step[] };
};
const budgetScript = budget.runs.steps.map((s) => s.run ?? "").join("\n");
/** Runs the budget action's script with `env` (CI_JOB_START, CI_TOOLCHAIN_S, CI_INSTALL_S): exit code and output. */
const run = (env: Record<string, string>) => {
	const p = Bun.spawnSync(["bash", "-c", budgetScript], {
		env: { PATH: process.env.PATH ?? "", ...env },
	});
	return { code: p.exitCode, out: p.stdout.toString() };
};
const now = () => Math.floor(Date.now() / 1000);

// The budget counts our work, not the runner's network: the bun binary download (setup-bun) is timed by the
// setup action and taken out; the tests stay inside the 30 s, and so does `bun install` up to 10 s (#1521, #1570).
describe("CI budget excludes the toolchain download (#1521)", () => {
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

// A `bun install` with the cache restored takes 3-8 s; twice on 2026-12-01 one shard took 47.6 and 50.2 s on the same
// lockfile while its siblings took 3.7 s, and the job went red with 11-17 s of tests (#1570). The install counts up to
// 10 s, so a dependency that slows every install is still caught; only the stall beyond it is the runner's disk.
describe("CI budget forgives a stalled install, not a slow one (#1570)", () => {
	it("passes the 65 s job of run 46690368733: 48 s install, 17 s of tests", () => {
		const r = run({ CI_JOB_START: String(now() - 65), CI_TOOLCHAIN_S: "1", CI_INSTALL_S: "48" });
		expect(r.code).toBe(0);
		expect(r.out).toContain("install stall 38s");
	});

	it("an install slow on every runner still counts up to 10 s", () => {
		// 12 s install + 22 s of tests: 10 + 22 = 32 > 30.
		expect(run({ CI_JOB_START: String(now() - 34), CI_INSTALL_S: "12" }).code).toBe(1);
		// 8 s install + 20 s of tests: nothing forgiven, inside the budget. Not on the 30 s boundary: the
		// script reads the clock when bash has started, a second or more later on a loaded machine (#1719).
		expect(run({ CI_JOB_START: String(now() - 28), CI_INSTALL_S: "8" }).code).toBe(0);
	});

	it("the setup action times exactly the install step", () => {
		const setup = Bun.YAML.parse(readFileSync(join(ACTIONS, "setup/action.yml"), "utf8")) as {
			runs: { steps: Step[] };
		};
		const steps = setup.runs.steps;
		const at = steps.findIndex((s) => s.run?.includes("bun install --frozen-lockfile"));
		expect(steps[at - 1]?.run).toContain("CI_INSTALL_START");
		expect(steps[at + 1]?.run).toContain("CI_INSTALL_S=");
	});
});

// The publish job holds the publish token: nothing it runs may move under the repository.
describe("workflows run only pinned code", () => {
	const github = join(import.meta.dir, "../../../../.github");
	const files = [...new Bun.Glob("{workflows,actions}/**/*.{yml,yaml}").scanSync(github)];
	const text = files.map((f) => readFileSync(join(github, f), "utf8")).join("\n");

	it("pins every action to a commit, with its version in a comment", () => {
		const loose = [...text.matchAll(/^\s*(?:- )?uses:\s*(.+)$/gm)]
			.map((m) => m[1] as string)
			.filter((u) => !u.startsWith("./") && !/@[0-9a-f]{40} # v\d+\.\d+\.\d+$/.test(u));
		expect(files.length).toBeGreaterThan(3);
		expect(loose).toEqual([]);
	});

	it("installs global npm packages at an exact version", () => {
		const installs = [...text.matchAll(/npm (?:i|install) (?:-g|--global) (\S+)/g)];
		expect(installs.map((m) => m[1]).filter((p) => !/@\d+\.\d+\.\d+$/.test(p ?? ""))).toEqual([]);
	});
});
