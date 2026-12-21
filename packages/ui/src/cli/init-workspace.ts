// A monorepo root (#1809): `package.json` `workspaces` (npm, yarn, bun, with or without a `catalog`) or a
// `pnpm-workspace.yaml`. The coding agents run from here, so `init --agents` sets them up once at this root; each app
// gets its own files from `init` run in its directory. `init` and `doctor` both say which apps those are.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const read = (file: string): Record<string, unknown> | null => {
	try {
		return JSON.parse(readFileSync(file, "utf8"));
	} catch {
		return null;
	}
};

/** The workspace patterns of `root`, or `null` when it is not a workspace root. */
function patterns(root: string): string[] | null {
	const ws = read(join(root, "package.json"))?.workspaces;
	if (Array.isArray(ws)) return ws.map(String);
	if (ws && typeof ws === "object" && Array.isArray((ws as { packages?: unknown }).packages))
		return (ws as { packages: unknown[] }).packages.map(String);
	const pnpm = join(root, "pnpm-workspace.yaml");
	if (!existsSync(pnpm)) return null;
	return [...readFileSync(pnpm, "utf8").matchAll(/^\s*-\s*["']?([^"'\s#]+)["']?/gm)].map(
		(m) => m[1]
	);
}

/** `apps/*` → every directory in `apps`; a plain path → itself. Negations and deeper globs are left out. */
function expand(root: string, pattern: string): string[] {
	if (pattern.startsWith("!")) return [];
	const base = pattern.replace(/\/\*\*?$/, "");
	if (base === pattern) return [pattern];
	const dir = join(root, base);
	if (!existsSync(dir)) return [];
	return readdirSync(dir, { withFileTypes: true })
		.filter((d) => d.isDirectory())
		.map((d) => `${base}/${d.name}`);
}

/** The workspace packages of `root` that are SvelteKit, Astro or Vite + Svelte apps, or `null` when `root` is not a workspace root. */
export function workspaceApps(root: string): string[] | null {
	const list = patterns(root);
	if (!list) return null;
	return list
		.flatMap((p) => expand(root, p))
		.filter((dir) => {
			const pkg = read(join(root, dir, "package.json"));
			const deps = { ...(pkg?.dependencies as object), ...(pkg?.devDependencies as object) };
			return "@sveltejs/kit" in deps || "astro" in deps || ("svelte" in deps && "vite" in deps);
		})
		.sort();
}

/**
 * Why `init` found no app here and what it does instead: with `agents` it sets up only the agents, at this root.
 * `doctor` uses the same text (without `agents`).
 */
export function noProjectMessage(root: string, agents = false): string {
	const apps = workspaceApps(root);
	if (!apps)
		return `No SvelteKit, Astro or Vite + Svelte project found (package.json needs @sveltejs/kit, astro, or svelte and vite)${agents ? ": only the agents are set up." : ". Run this in the project root."}`;
	const where = `This is a workspace root (apps: ${apps.length ? apps.join(", ") : "none has the kit yet"})`;
	return agents
		? `${where}: the agents are set up here, once for the whole repo. Run \`codeatlas-ui init\` in each app for its own files.`
		: `${where}: run \`codeatlas-ui init\` in each app for its files, and \`init --agents\` here, once for the whole repo.`;
}
