/**
 * The steps of `bun run validate`, one list for the land gate and the release. What reads `packages/ui/dist` needs the
 * build; the rest starts beside it. In priority order: the longest first, so the last step to end started early.
 *
 * The release runs each part on a runner of its own (#2892): all of them on one 4-core runner took the tests past
 * their time, on checks that pass.
 */
import type { Step } from "./validate-report.ts";

export const PARTS = ["tests", "slow", "checks"] as const;
export type Part = (typeof PARTS)[number];
export const isPart = (value: string): value is Part =>
	(PARTS as readonly string[]).includes(value);

export interface ValidateStep extends Step {
	needs?: string;
	/** @default "checks" */
	part?: Part;
}

const slowUnitFiles = () =>
	[...new Bun.Glob("**/*.slow.ts").scanSync("packages/ui/tests")]
		.sort()
		.map((f) => `./packages/ui/tests/${f}`);

const BUILD = "build package";
const built = (step: ValidateStep): ValidateStep => ({ ...step, needs: BUILD });
const STEPS: ValidateStep[] = [
	{ name: BUILD, cmd: ["bun", "run", "build"], cwd: "packages/ui" },
	// ~23 s of jscpd: over CI's 30 s job budget, so the land gate holds it (#1727). Sources only: no dist.
	{ name: "duplicate ratchet", cmd: ["bun", "run", "lint:dupes"] },
	// The slow unit files (`*.slow.ts`: the build cache guard 16 s, the docs samples 14 s (#821), and every file that
	// builds the manifest, 1.5 to 2.5 s each (#1654)) run beside the rest, not in CI's unit shards: they would take
	// the 30 s budget of the shard they land in. One `bun test` runs them in parallel.
	built({
		name: "slow unit tests",
		part: "slow",
		cmd: ["bun", "scripts/test/unit-tests.ts", "--parallel", ...slowUnitFiles()],
	}),
	built({ name: "types (site)", cmd: ["bun", "run", "check"], cwd: "site" }),
	// Unit, site, DOM and SSR, each a run of its own: the DOM preload registers a global window (scripts/test/layers.ts).
	built({ name: "tests (unit, DOM, SSR)", part: "tests", cmd: ["bun", "run", "test"] }),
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

/** The steps of `part`, with the build they need; all of them without one. */
export const stepsOf = (part?: Part): ValidateStep[] =>
	STEPS.filter((s) => !part || s.name === BUILD || (s.part ?? "checks") === part);
