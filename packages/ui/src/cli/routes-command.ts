// `codeatlas-ui routes [--changed] [--json] [--dir <app>]` (#1810): the routes of the app, or the ones its changes
// since git HEAD touch, for `codeatlas-ui audit` and for any gate that audits what changed.
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { changedFiles, type Git, projectFiles } from "./check/run.ts";
import { type ChangedRoutes, routesForChanged, SOURCE } from "./routes.ts";

/** The routes of the app in `cwd`: every one, or those `--changed` files touch (which throws outside a git repository). */
export function appRoutes(
	cwd: string,
	changed: boolean,
	git?: Git,
	every?: { skipped: string[] }
): ChangedRoutes {
	const files = projectFiles(cwd, git, SOURCE);
	const read = (f: string) => {
		try {
			return readFileSync(resolve(cwd, f), "utf8");
		} catch {
			return "";
		}
	};
	// Astro answers `/x` with a 404 under `trailingSlash: "always"`.
	const config = readdirSync(cwd).find((f) => /^astro\.config\.[mc]?[jt]s$/.test(f));
	const slash = !!config && /trailingSlash:\s*["']always["']/.test(read(config));
	const from = changed ? changedFiles(cwd, git, SOURCE) : files;
	return routesForChanged(from, files, read, slash, every);
}

/** Prints the routes (one a line, or `{ routes, notes }` with `--json`); exit 1 when git cannot list the changes. */
export function routesCommand(
	opts: { dir?: string; changed: boolean; json: boolean },
	io: { out: (t: string) => void; err: (t: string) => void; git?: Git }
): number {
	let result: ChangedRoutes;
	try {
		result = appRoutes(resolve(opts.dir ?? "."), opts.changed, io.git);
	} catch (e) {
		io.err(`routes: needs a git repository: ${(e as Error).message.split("\n")[0]}`);
		return 1;
	}
	if (opts.json) io.out(JSON.stringify(result));
	else {
		if (result.routes.length) io.out(result.routes.join("\n"));
		for (const n of result.notes) io.err(`note: ${n}`);
	}
	return 0;
}
