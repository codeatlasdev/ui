#!/usr/bin/env bun
/**
 * `atlas_affected` for this repo (atlas.yaml `affected.command`): the changed files on stdin, one per line, and on
 * stdout `{ tasks, tests, routes, builds }`, from the same selection the gate runs (`scripts/test-changed.ts`): the
 * component test files whose imports reach a change (scripts/test-graph.ts), the docs routes it renders
 * (scripts/route-impact.ts), and which builds it needs. An agent runs these instead of the whole suite.
 */
import { select } from "./route-impact.ts";
import { affected, buildGraph, isSharedComponent } from "./test-graph.ts";

export interface Affected {
	tasks: string[];
	tests: string[];
	routes: string[];
	builds: string[];
}

/** Action labels of atlas.yaml: `tasks` must name one, or atlas rejects the answer. */
export const TASKS = { check: "Check", unit: "Unit tests", affected: "Affected tests" } as const;

export function plan(changed: string[]): Affected {
	const files = changed.map((f) => f.trim()).filter(Boolean);
	if (!files.length) return { tasks: [], tests: [], routes: [], builds: [] };
	const graph = buildGraph();
	const shared = files.some(isSharedComponent);
	const candidates = [...graph.tests.browser, ...graph.tests.ssr, ...graph.tests.vrt];
	const tests = shared
		? ["every component test (a shared file changed)"]
		: [...affected(graph, candidates, files).keys()].sort();
	const sel = select(files);
	const routes = sel.all ? [`every route (${sel.reason})`] : sel.routes;
	const pkg = files.some(
		(f) => f.startsWith("packages/ui/src/") || f === "packages/ui/package.json"
	);
	const site = sel.all || sel.routes.length > 0 || files.some((f) => f.startsWith("site/"));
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
		...(tests.length || routes.length ? [TASKS.affected] : []),
	];
	return { tasks, tests, routes, builds };
}

if (import.meta.main) {
	const stdin = await new Response(Bun.stdin.stream()).text();
	process.stdout.write(`${JSON.stringify(plan(stdin.split("\n")))}\n`);
}
