#!/usr/bin/env bun
/**
 * `atlas_affected` for this repo (atlas.yaml `affected.command`): the changed files on stdin, one per line, and on
 * stdout `{ tasks, tests, routes, builds }`. `tests` are the DOM and SSR tests in the folder of each changed file
 * (a component's tests sit next to it); `routes` stays empty, since 5.x runs no browser sweep (#1769).
 */
import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");

export interface Affected {
	tasks: string[];
	tests: string[];
	routes: string[];
	builds: string[];
}

/** Action labels of atlas.yaml: `tasks` must name one, or atlas rejects the answer. */
export const TASKS = { check: "Check", unit: "Unit tests", dom: "DOM tests" } as const;

const COMPONENT_TEST = /\.(dom|ssr)\.test\.ts$/;

/** The DOM and SSR test files in `dir` (repo-relative), none when it does not exist. */
function testsIn(dir: string): string[] {
	try {
		return readdirSync(join(ROOT, dir))
			.filter((f) => COMPONENT_TEST.test(f))
			.map((f) => `${dir}/${f}`);
	} catch {
		return [];
	}
}

export function plan(changed: string[]): Affected {
	const files = changed.map((f) => f.trim()).filter(Boolean);
	if (!files.length) return { tasks: [], tests: [], routes: [], builds: [] };
	const src = files.filter((f) => f.startsWith("packages/ui/src/"));
	const tests = [...new Set(src.flatMap((f) => testsIn(dirname(f))))].sort();
	const pkg = src.length > 0 || files.includes("packages/ui/package.json");
	const site = files.some((f) => f.startsWith("site/"));
	const builds = [
		...(pkg ? ["packages/ui (bun run build:pkg)"] : []),
		...(site ? ["site (bun run --cwd site build)"] : []),
	];
	const code = files.some((f) => /\.(ts|svelte|astro|mdx?)$/.test(f));
	const tasks = [
		...(code ? [TASKS.check] : []),
		...(files.some((f) => f.startsWith("packages/ui/") || f.startsWith("scripts/"))
			? [TASKS.unit]
			: []),
		...(tests.length ? [TASKS.dom] : []),
	];
	return { tasks, tests, routes: [], builds };
}

if (import.meta.main) {
	const stdin = await new Response(Bun.stdin.stream()).text();
	process.stdout.write(`${JSON.stringify(plan(stdin.split("\n")))}\n`);
}
