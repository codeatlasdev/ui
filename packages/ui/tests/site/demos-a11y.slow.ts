/**
 * axe on every live example of the site, in happy-dom (no colour contrast, no screen reader): #2799. A new example is
 * covered with no edit. It runs in `validate` with the other `*.slow.ts`; the examples import the built package, as
 * the site does, so run `bun run build` in `packages/ui` after changing a component.
 */
import { describe, expect, it } from "bun:test";
import { availableParallelism } from "node:os";
import { join } from "node:path";
import { allDemos, demoFiles, EXCEPTIONS } from "./demos-a11y-list.ts";

const PACKAGE = join(import.meta.dir, "../..");
const WORKERS = Math.min(6, Math.max(1, availableParallelism() - 1));

async function runWorker(index: number) {
	const proc = Bun.spawn(
		[
			process.execPath,
			"test",
			"--conditions",
			"browser",
			// As the site's build does: a subpath with components answers to it.
			"--conditions",
			"svelte",
			"--preload",
			"./tests/_helpers/dom-layer/preload.ts",
			"./tests/site/demos-a11y.run.ts",
		],
		{
			cwd: PACKAGE,
			env: { ...process.env, CA_DEMOS_WORKER: `${index}/${WORKERS}`, FORCE_COLOR: "0" },
			stdout: "pipe",
			stderr: "pipe",
		}
	);
	const [out, err, code] = await Promise.all([
		new Response(proc.stdout).text(),
		new Response(proc.stderr).text(),
		proc.exited,
	]);
	return { output: `${out}${err}`, code, passed: Number(/^\s*(\d+) pass$/m.exec(err)?.[1] ?? 0) };
}

describe("live examples of the site", () => {
	it("every exception names a file that exists", () => {
		const files = new Set(allDemos());
		expect(Object.keys(EXCEPTIONS).filter((f) => !files.has(f))).toEqual([]);
	});

	it("each renders something and passes axe", async () => {
		const runs = await Promise.all(Array.from({ length: WORKERS }, (_, i) => runWorker(i)));
		expect(runs.filter((r) => r.code !== 0).map((r) => r.output)).toEqual([]);
		const checked = runs.reduce((sum, r) => sum + r.passed, 0);
		expect(checked).toBe(allDemos().length - Object.keys(EXCEPTIONS).length);
	}, 600_000);
});
