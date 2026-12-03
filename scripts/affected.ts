#!/usr/bin/env bun
/**
 * `atlas_affected` for this repo (atlas.yaml `affected.command`): the changed files on stdin, one per line, and on
 * stdout `{ tasks, tests, routes, builds }`, from the same selection the gate runs (`scripts/test-changed.ts`): the
 * component test files whose imports reach a change (scripts/test-graph.ts), the docs routes it renders
 * (scripts/route-impact.ts), and which builds it needs. An agent runs these instead of the whole suite.
 */
import { spawnSync } from "node:child_process";
import { ROOT, select } from "./route-impact.ts";
import {
	affected,
	buildGraph,
	gitRevisions,
	isSharedComponent,
	type Revisions,
	withoutInert,
} from "./test-graph.ts";

export interface Affected {
	tasks: string[];
	tests: string[];
	routes: string[];
	builds: string[];
}

/** Action labels of atlas.yaml: `tasks` must name one, or atlas rejects the answer. */
export const TASKS = { check: "Check", unit: "Unit tests", affected: "Affected tests" } as const;

/** Base of the comparison: the gate's (`CA_TEST_BASE`, else the merge base with origin/main). */
function gateBase(): string | undefined {
	const ref = process.env.CA_TEST_BASE ?? "origin/main";
	const args = process.env.CA_TEST_BASE ? ["rev-parse", ref] : ["merge-base", "HEAD", ref];
	const r = spawnSync("git", args, { cwd: ROOT, encoding: "utf8" });
	return r.status === 0 ? r.stdout.trim() : undefined;
}

/** `rev` reads a file at the base and now; without it nothing is filtered (a full answer, never a hole). */
export function plan(changed: string[], rev?: Revisions): Affected {
	const trimmed = changed.map((f) => f.trim()).filter(Boolean);
	const files = rev ? withoutInert(trimmed, rev) : trimmed;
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
	const base = gateBase();
	const changed = stdin.split("\n");
	process.stdout.write(`${JSON.stringify(plan(changed, base ? gitRevisions(base) : undefined))}\n`);
}
