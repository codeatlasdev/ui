#!/usr/bin/env bun
/**
 * `atlas_affected` for this repo (atlas.yaml `affected.command`): the changed files on stdin, one per line, and on
 * stdout `{ tasks, tests, routes, builds }`. `tests`: the DOM and SSR tests beside a changed component, the unit
 * tests that import a changed script, the theme tests for a style. `routes`: the pages a changed site page renders,
 * to look at by hand (5.x runs no browser sweep, #1769).
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { cli } from "../lib/cli.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");

export interface Affected {
	tasks: string[];
	tests: string[];
	routes: string[];
	builds: string[];
}

/** Action labels of atlas.yaml: `tasks` must name one, or atlas rejects the answer. */
export const TASKS = {
	check: "Check",
	unit: "Unit tests",
	dom: "DOM tests",
	size: "Size",
} as const;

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

/** The unit tests that import one of these scripts, by the end of the path they import it with. */
function testsOf(scripts: string[]): string[] {
	const imports = scripts.map((f) => `/${f.replace(/^packages\/ui\//, "")}"`);
	if (!imports.length) return [];
	return [...new Bun.Glob("packages/ui/tests/**/*.{test,slow}.ts").scanSync(ROOT)]
		.map((f) => f.replaceAll("\\", "/"))
		.filter((test) => {
			const text = readFileSync(join(ROOT, test), "utf8");
			return imports.some((i) => text.includes(i));
		});
}

/** The URL of a site page; none for a file that is not a static page. */
function routeOf(file: string): string | undefined {
	const doc = /^site\/src\/content\/docs\/(.+)\.mdx?$/.exec(file);
	const page = /^site\/src\/pages\/(.+)\.(astro|mdx?)$/.exec(file);
	const path = doc ? `docs/${doc[1]}` : page?.[1];
	if (path === undefined || path.includes("[")) return;
	const clean = path.replace(/(^|\/)index$/, "");
	return clean ? `/${clean}/` : "/";
}

export function plan(changed: string[]): Affected {
	const files = changed.map((f) => f.trim()).filter(Boolean);
	if (!files.length) return { tasks: [], tests: [], routes: [], builds: [] };
	const src = files.filter((f) => f.startsWith("packages/ui/src/"));
	const styled = src.some((f) => f.endsWith(".css"));
	const scripts = files.filter((f) => /^(packages\/ui\/)?scripts\/.+\.ts$/.test(f));
	const tests = [
		...new Set([
			...src.flatMap((f) => testsIn(dirname(f))),
			...testsOf(scripts),
			...(styled ? ["packages/ui/tests/theme"] : []),
		]),
	].sort();
	const pkg = src.length > 0 || files.includes("packages/ui/package.json");
	const site = files.some((f) => f.startsWith("site/"));
	const builds = [
		...(pkg ? ["packages/ui (bun run build:pkg)"] : []),
		...(site ? ["site (bun run --cwd site build)"] : []),
	];
	const code = styled || files.some((f) => /\.(ts|svelte|astro|mdx?)$/.test(f));
	const tasks = [
		...(code ? [TASKS.check] : []),
		...(files.some((f) => f.startsWith("packages/ui/") || f.startsWith("scripts/"))
			? [TASKS.unit]
			: []),
		...(tests.some((t) => COMPONENT_TEST.test(t)) ? [TASKS.dom] : []),
		...(pkg ? [TASKS.size] : []),
	];
	const routes = [...new Set(files.flatMap((f) => routeOf(f) ?? []))].sort();
	return { tasks, tests, routes, builds };
}

if (import.meta.main) {
	cli({
		usage: `usage: git diff --name-only | bun scripts/workflow/affected.ts   { tasks, tests, routes, builds } as JSON`,
		options: { json: { type: "boolean" } },
	});
	const stdin = await new Response(Bun.stdin.stream()).text();
	process.stdout.write(`${JSON.stringify(plan(stdin.split("\n")))}\n`);
}
