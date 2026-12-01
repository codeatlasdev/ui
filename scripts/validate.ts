import { isClean, markGated, treeOf } from "./gated.ts";
import { unitTestArgs, unitTestEnv } from "./unit-tests.ts";

// `bun run validate`: every gate CI's validate job runs, in parallel where they don't depend
// on each other. Output of each step is buffered and printed only if it fails.
//
//   phase 0: package build (svelte-check self-imports resolve to dist/)
//   phase 1 (parallel, needs dist/ for the last two): generated themes, token lint, Biome, unit tests,
//     test/config type check, package type check, site type check, size budget
// The slowest step (unit tests, ~30 s) is queued first so it starts at once; nothing else waits for it.
// Locally at most 4 steps run at once; CI runs the whole phase in parallel. `bun run validate` has a 90 s
// budget (scripts/test-run.ts).

type Step = { name: string; cmd: string[]; cwd?: string };

const phase0: Step[] = [
	{ name: "build package", cmd: ["bun", "run", "build"], cwd: "packages/ui" },
];

const phase1: Step[] = [
	{ name: "unit tests", cmd: ["bun", "run", "test:unit"] },
	// The DOM layer (#1354): component tests on happy-dom, a run of its own because its preload registers a global window.
	{ name: "DOM tests", cmd: ["bun", "run", "test:dom"], cwd: "packages/ui" },
	// The two slowest unit files (16 s and 14 s, #821) run beside the rest instead of inside it.
	{
		name: "build cache guard",
		cmd: ["bun", "test", ...unitTestArgs(), "./packages/ui/tests/build-cache.slow.ts"],
	},
	{
		name: "docs samples",
		cmd: ["bun", "test", ...unitTestArgs(), "./packages/ui/tests/docs-samples.slow.ts"],
	},
	{ name: "types (package)", cmd: ["bun", "run", "check"], cwd: "packages/ui" },
	{ name: "types (site)", cmd: ["bun", "run", "check"], cwd: "site" },
	{ name: "themes up to date", cmd: ["bun", "run", "themes:check"], cwd: "packages/ui" },
	{ name: "token lint", cmd: ["bun", "run", "lint:tokens"], cwd: "packages/ui" },
	{ name: "biome", cmd: ["bun", "run", "lint"] },
	{ name: "types (tests, configs)", cmd: ["bun", "run", "check:native"] },
	{ name: "size budget", cmd: ["bun", "run", "size"], cwd: "packages/ui" },
];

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
	const secs = ((performance.now() - start) / 1000).toFixed(1);
	if (code === 0) {
		console.log(`  ✓ ${step.name} (${secs}s)`);
		return true;
	}
	console.log(`  ✗ ${step.name} (${secs}s)\n${out}${err}`);
	return false;
}

const start = performance.now();
async function runPhase(phase: Step[]): Promise<boolean> {
	let next = 0;
	let ok = true;
	const worker = async () => {
		while (next < phase.length) if (!(await run(phase[next++]))) ok = false;
	};
	const limit = process.env.CI ? phase.length : 4;
	await Promise.all(Array.from({ length: Math.min(limit, phase.length) }, worker));
	return ok;
}

for (const phase of [phase0, phase1]) {
	if (!(await runPhase(phase))) process.exit(1);
}
console.log(`validate ok in ${((performance.now() - start) / 1000).toFixed(1)}s`);
// A clean tree that passed is not validated again by the pre-push hook (scripts/pre-push.ts).
if (isClean()) markGated(treeOf());
