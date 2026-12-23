import { cli } from "../lib/cli.ts";
import { gateSteps } from "../lib/cpu-cap.ts";
import { unitTestEnv } from "../test/unit-tests.ts";
import { isClean, markGated, treeOf } from "./gated.ts";
import { type FailedStep, failureSummary, type Step } from "./validate-report.ts";

// `bun run validate`: every gate CI's validate job runs, in parallel where they don't depend
// on each other. Output of each step is buffered and printed only if it fails.
//
//   phase 0: package build (svelte-check self-imports resolve to dist/)
//   phase 1 (parallel, needs dist/ for the last two): generated themes, token lint, oxlint + oxfmt, unit tests,
//     test/config type check, package type check, site type check, size budget
// The tests is queued first so it starts at once; nothing else waits for it.
// Locally at most 4 steps run at once; a GitHub runner runs the whole phase in parallel (`gateSteps`).
// `bun run validate` has a 90 s budget (scripts/test/test-run.ts).

cli({
	usage: `usage: bun run validate   the land gate: build, types, lint, every test, ratchets, size (~30 s)
Run something narrower while editing: bun run test <file>, bun run lint, bun run check:types.`,
});

const slowUnitFiles = () =>
	[...new Bun.Glob("**/*.slow.ts").scanSync("packages/ui/tests")]
		.sort()
		.map((f) => `./packages/ui/tests/${f}`);

const phase0: Step[] = [
	{ name: "build package", cmd: ["bun", "run", "build"], cwd: "packages/ui" },
];

const phase1: Step[] = [
	// Unit, site, DOM and SSR, each a run of its own: the DOM preload registers a global window (scripts/test/layers.ts).
	{ name: "tests (unit, DOM, SSR)", cmd: ["bun", "run", "test"] },
	// The slow unit files (`*.slow.ts`: the build cache guard 16 s, the docs samples 14 s (#821), and every file that
	// builds the manifest, 1.5 to 2.5 s each (#1654)) run beside the rest, not in CI's unit shards: they would take
	// the 30 s budget of the shard they land in. One `bun test` runs them in parallel.
	{
		name: "slow unit tests",
		cmd: ["bun", "scripts/test/unit-tests.ts", "--parallel", ...slowUnitFiles()],
	},
	{ name: "types (package)", cmd: ["bun", "run", "check"], cwd: "packages/ui" },
	{ name: "types (site)", cmd: ["bun", "run", "check"], cwd: "site" },
	{ name: "themes up to date", cmd: ["bun", "run", "themes:check"], cwd: "packages/ui" },
	{ name: "token lint", cmd: ["bun", "run", "lint:tokens"], cwd: "packages/ui" },
	{ name: "lint (oxlint + oxfmt)", cmd: ["bun", "run", "lint"] },
	{ name: "file size ratchet", cmd: ["bun", "run", "lint:size"] },
	{ name: "literal value ratchet", cmd: ["bun", "run", "lint:literals"] },
	// ~23 s of jscpd: over CI's 30 s job budget, so the land gate holds it (#1727).
	{ name: "duplicate ratchet", cmd: ["bun", "run", "lint:dupes"] },
	{ name: "types (tests, configs)", cmd: ["bun", "run", "check:types"] },
	{ name: "size budget", cmd: ["bun", "run", "size"], cwd: "packages/ui" },
];

const failed: FailedStep[] = [];

async function run(step: Step): Promise<void> {
	const start = performance.now();
	const proc = Bun.spawn(step.cmd, {
		cwd: step.cwd,
		stdout: "pipe",
		stderr: "pipe",
		env: { ...process.env, ...unitTestEnv(), FORCE_COLOR: "1" },
	});
	const [out, err, code] = await Promise.all([
		new Response(proc.stdout).text(),
		new Response(proc.stderr).text(),
		proc.exited,
	]);
	const secs = ((performance.now() - start) / 1000).toFixed(1);
	if (code === 0) {
		console.log(`  ✓ ${step.name} (${secs}s)`);
		return;
	}
	console.log(`  ✗ ${step.name} (${secs}s)\n${out}${err}`);
	failed.push({ ...step, output: `${out}${err}` });
}

const start = performance.now();
async function runPhase(phase: Step[]): Promise<void> {
	let next = 0;
	const worker = async () => {
		while (next < phase.length) await run(phase[next++]);
	};
	await Promise.all(Array.from({ length: gateSteps(phase.length) }, worker));
}

for (const phase of [phase0, phase1]) {
	await runPhase(phase);
	if (failed.length) {
		console.error(failureSummary(failed));
		process.exit(1);
	}
}
console.log(`validate ok in ${((performance.now() - start) / 1000).toFixed(1)}s`);
// A clean tree that passed is not validated again by the pre-push hook (scripts/workflow/pre-push.ts).
if (isClean()) markGated(treeOf());
