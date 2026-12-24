// `codeatlas-ui component <Name...>` (#2421): the API of a component or an export with only a shell, from the package
// the project installs, in the words of the MCP server.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { hitLine, searchCapability } from "./capability-search.ts";
import { PACKAGE } from "./check/catalog.ts";
import { lookupComponent, lookupExport } from "./lookup.ts";

/**
 * The `components.json` of the package `cwd` installs: its own `node_modules` or a parent's, else that of a workspace
 * under it (an isolated linker puts none at the root), else this package's.
 */
export function manifestFile(cwd: string, own: string): string {
	const installed = (dir: string) => join(dir, "node_modules", PACKAGE, "dist", "components.json");
	for (let dir = cwd; ; dir = dirname(dir)) {
		if (existsSync(installed(dir))) return installed(dir);
		if (dirname(dir) === dir) break;
	}
	for (const group of ["apps", "packages"]) {
		if (!existsSync(join(cwd, group))) continue;
		for (const name of readdirSync(join(cwd, group)).sort())
			if (existsSync(installed(join(cwd, group, name)))) return installed(join(cwd, group, name));
	}
	return own;
}

export function componentCommand(
	{ names, list, json }: { names: string[]; list: boolean; json: boolean },
	{
		cwd,
		own,
		out,
		err,
	}: { cwd: string; own: string; out: (t: string) => void; err: (t: string) => void }
): number {
	const manifest = JSON.parse(readFileSync(manifestFile(cwd, own), "utf8"));
	if (list) {
		const query = names.join(" ");
		const hits = query
			? searchCapability(manifest, query, 12)
			: manifest.components.map((c: { name: string; import: string }) => ({
					...c,
					component: true,
					uses: [],
				}));
		if (!hits.length) {
			err(`nothing matches "${query}": \`codeatlas-ui component --list\` lists every component`);
			return 1;
		}
		out(json ? JSON.stringify(hits, null, 2) : hits.map(hitLine).join("\n"));
		return 0;
	}
	if (!names.length) {
		err("component: give a name (`codeatlas-ui component Button`) or --list [words]");
		return 1;
	}
	const answers = names.map((name) => {
		const component = lookupComponent(manifest, name);
		if (component.ok) return component;
		const other = lookupExport(manifest, name);
		return other.ok ? other : component.text.includes("not a component") ? other : component;
	});
	for (const a of answers) if (!a.ok) err(a.text);
	const found = answers.filter((a) => a.ok).map((a) => a.text);
	if (found.length) out(json && found.length > 1 ? `[${found.join(",\n")}]` : found.join("\n"));
	return found.length === names.length ? 0 : 1;
}
