import { cli } from "../lib/cli.ts";
import { gateSteps } from "../lib/cpu-cap.ts";
import { unitTestEnv } from "../test/unit-tests.ts";
import { isClean, markGated, treeOf } from "./gated.ts";
import { runSteps } from "./schedule.ts";
import { type FailedStep, failureSummary, rerun, type Step } from "./validate-report.ts";

// `bun run validate`: every gate CI's validate job runs, side by side where they don't depend on each other. Output of
// each step is buffered and printed only if it fails. What reads `packages/ui/dist` needs the build; the rest starts
// beside it. The list is in priority order: the longest first, so the last step to end started early.
// Locally at most 4 steps run at once; a GitHub runner runs every ready one in parallel (`gateSteps`).
// `bun run validate` has a 90 s budget (scripts/test/test-run.ts).

const { flags } = cli({
	usage: `usage: bun run validate          the land gate: build, types, lint, every test, ratchets, size
       bun run validate --json   the result on stdout as JSON, progress on stderr
Run something narrower while editing: bun run test <file>, bun run lint, bun run check:types.`,
	options: { json: { type: "boolean" } },
});
const print = flags.json ? console.error : console.log;

const slowUnitFiles = () =>
	[...new Bun.Glob("**/*.slow.ts").scanSync("packages/ui/tests")]
		.sort()
		.map((f) => `./packages/ui/tests/${f}`);

const BUILD = "build package";
const built = (step: Step) => ({ ...step, needs: BUILD });
const steps: (Step & { needs?: string })[] = [
	{ name: BUILD, cmd: ["bun", "run", "build"], cwd: "packages/ui" },
	// ~23 s of jscpd: over CI's 30 s job budget, so the land gate holds it (#1727). Sources only: no dist.
	{ name: "duplicate ratchet", cmd: ["bun", "run", "lint:dupes"] },
	// The slow unit files (`*.slow.ts`: the build cache guard 16 s, the docs samples 14 s (#821), and every file that
	// builds the manifest, 1.5 to 2.5 s each (#1654)) run beside the rest, not in CI's unit shards: they would take
	// the 30 s budget of the shard they land in. One `bun test` runs them in parallel.
	built({
		name: "slow unit tests",
		cmd: ["bun", "scripts/test/unit-tests.ts", "--parallel", ...slowUnitFiles()],
	}),
	built({ name: "types (site)", cmd: ["bun", "run", "check"], cwd: "site" }),
	// Unit, site, DOM and SSR, each a run of its own: the DOM preload registers a global window (scripts/test/layers.ts).
	built({ name: "tests (unit, DOM, SSR)", cmd: ["bun", "run", "test"] }),
	built({ name: "types (package)", cmd: ["bun", "run", "check"], cwd: "packages/ui" }),
	built({ name: "size budget", cmd: ["bun", "run", "size"], cwd: "packages/ui" }),
	// After the build: it writes files the formatter checks.
	built({ name: "lint (oxlint + oxfmt)", cmd: ["bun", "run", "lint"] }),
	{ name: "literal value ratchet", cmd: ["bun", "run", "lint:literals"] },
	built({ name: "types (tests, configs)", cmd: ["bun", "run", "check:types"] }),
	{ name: "file size ratchet", cmd: ["bun", "run", "lint:size"] },
	{ name: "token lint", cmd: ["bun", "run", "lint:tokens"], cwd: "packages/ui" },
	{ name: "themes up to date", cmd: ["bun", "run", "themes:check"], cwd: "packages/ui" },
];

const failed: FailedStep[] = [];
const times: { name: string; ok: boolean; seconds: number }[] = [];

async function run(step: Step): Promise<boolean> {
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
	const seconds = (performance.now() - start) / 1000;
	const ok = code === 0;
	times.push({ name: step.name, ok, seconds: Number(seconds.toFixed(1)) });
	print(`  ${ok ? "✓" : "✗"} ${step.name} (${seconds.toFixed(1)}s)${ok ? "" : `\n${out}${err}`}`);
	if (!ok) failed.push({ ...step, output: `${out}${err}` });
	return ok;
}

const start = performance.now();
const skipped = await runSteps(steps, gateSteps(steps.length), run);
const seconds = Number(((performance.now() - start) / 1000).toFixed(1));
if (flags.json) {
	const red = failed.map((s) => ({ name: s.name, rerun: rerun(s), output: s.output }));
	console.log(JSON.stringify({ ok: !red.length, seconds, steps: times, skipped, failed: red }));
}
if (failed.length) {
	console.error(failureSummary(failed));
	process.exit(1);
}
print(`validate ok in ${seconds}s`);
// A clean tree that passed is not validated again by the pre-push hook (scripts/workflow/pre-push.ts).
if (isClean()) markGated(treeOf());
