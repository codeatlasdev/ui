// `bun test` for the unit suite, with the per-test timeout this repo decides (#1304).
//
// On Windows a fresh worktree loads every native binary and spawned tool for the first time on its first run
// (lightningcss 9.7 s cold against 0.2 s warm, esbuild bundles, `node dist/bin/ca-ui-mcp.js` in a hook), and that
// one-time cost alone ran past Bun's 5 s default in land gates. Tests and hooks get 30 s there; macOS, Linux and CI
// keep the 5 s default, so a genuinely slow test is still caught. It has to be the `--timeout` flag:
// `setDefaultTimeout` in the preload only reaches the first file of a run, and bunfig.toml has no timeout key.
// `CA_UNIT_TIMEOUT` tells `tests/unit-timeout.test.ts` that the run came through here.
//
//   bun scripts/test/unit-tests.ts [bun test args…]     (`bun run test`, test:dom, test:ssr, validate)
//
// Under scripts/test/test-run.ts (`CA_TEST_TIMINGS` set) the run also records each file's duration, so a run over its
// budget prints the slowest files (#1925; the only writer used to be Vitest's reporter, gone with #1921).

import { appendFileSync, existsSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const WIN_TIMEOUT_MS = 30_000;

/**
 * The args with `bun test` writing this run's per-file durations to `file`. A `--timings` the caller gave is dropped:
 * `bun test` merges every file it reads into the one it writes, so files this run did not touch would be reported.
 */
export const timingArgs = (args: string[], file: string): string[] => [
	`--timings=${file}`,
	"--update-timings",
	...args.filter((a) => !/^--(update-)?timings(=|$)/.test(a)),
];

/** Appends the durations `bun test` wrote to `bunTimings` as test-run's `{name, ms}` lines in `jsonl`. */
export function appendTimings(bunTimings: string, jsonl: string): void {
	if (!existsSync(bunTimings)) return;
	const { files } = JSON.parse(readFileSync(bunTimings, "utf8")) as {
		files: Record<string, number>;
	};
	const lines = Object.entries(files).map(([name, ms]) => `${JSON.stringify({ name, ms })}\n`);
	appendFileSync(jsonl, lines.join(""));
}

/** Flags to put after `bun test`. */
export const unitTestArgs = (): string[] =>
	process.platform === "win32" ? ["--timeout", String(WIN_TIMEOUT_MS)] : [];

/**
 * Environment for a `bun test` child started with `unitTestArgs()`, spread over `process.env`. Git hands a hook the
 * repository it runs for (a push from a worktree sets GIT_DIR): unset, so a test's temporary repository is the one
 * git reaches, in the hook as in `bun run test` (#1976). `undefined` drops the variable from the child.
 */
export const unitTestEnv = (): Record<string, string | undefined> => ({
	GIT_DIR: undefined,
	GIT_WORK_TREE: undefined,
	GIT_INDEX_FILE: undefined,
	GIT_OBJECT_DIRECTORY: undefined,
	GIT_COMMON_DIR: undefined,
	...(process.platform === "win32" ? { CA_UNIT_TIMEOUT: String(WIN_TIMEOUT_MS) } : {}),
});

if (import.meta.main) {
	const record = process.env.CA_TEST_TIMINGS;
	const own = join(tmpdir(), `ca-bun-timings-${process.pid}.json`);
	const args = process.argv.slice(2);
	const proc = Bun.spawn(
		["bun", "test", ...unitTestArgs(), ...(record ? timingArgs(args, own) : args)],
		{
			stdio: ["inherit", "inherit", "inherit"],
			env: { ...process.env, ...unitTestEnv() },
		}
	);
	const code = await proc.exited;
	if (record) {
		appendTimings(own, record);
		rmSync(own, { force: true });
	}
	process.exit(code);
}
