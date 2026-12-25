import { cli, refuse } from "../lib/cli.ts";
import { gateSteps } from "../lib/cpu-cap.ts";
import { unitTestEnv } from "../test/unit-tests.ts";
import { isClean, markGated, treeOf } from "./gated.ts";
import { runSteps } from "./schedule.ts";
import { type FailedStep, failureSummary, rerun, type Step } from "./validate-report.ts";
import { isPart, PARTS, stepsOf } from "./validate-steps.ts";

// `bun run validate`: every step of `validate-steps.ts`, side by side where they don't depend on each other. Output of
// each step is buffered and printed only if it fails.
// Locally at most 4 steps run at once; a GitHub runner runs every ready one in parallel (`gateSteps`).
// `bun run validate` has a 90 s budget (scripts/test/test-run.ts).

const { flags } = cli({
	usage: `usage: bun run validate          the land gate: build, types, lint, every test, ratchets, size
       bun run validate --json   the result on stdout as JSON, progress on stderr
       bun run validate --part=<tests|slow|checks>   one third of it: the release runs each on its own runner
Run something narrower while editing: bun run test <file>, bun run lint, bun run check:types.`,
	options: { json: { type: "boolean" }, part: { type: "string" } },
});
const { part } = flags;
if (part !== undefined && !isPart(part)) refuse(`--part is one of ${PARTS.join(", ")}`);
const steps = stepsOf(part);
const print = flags.json ? console.error : console.log;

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
if (!part && isClean()) markGated(treeOf());
