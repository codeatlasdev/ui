/**
 * `checkNavRoutes`: every page has a menu entry and every entry has a page (#2599). Node and Bun only (it reads the
 * routes folder); `node:fs` is taken at the call, so this module still loads in a browser.
 */

interface Entry {
	path?: string;
	href?: string;
	basePath?: string;
	items?: Entry[];
}

/** The menu to check: `modules` or `destinations` of the shell, or the tree given to `defineNav`. */
export type CheckedNav =
	| readonly object[]
	| { modules: readonly object[]; screens?: readonly object[] };

export interface CheckNavRoutesOptions {
	/** Routes that need no entry, and entries that need no page: `"/p/[id]"` or `"/p/:id"`. */
	ignore?: string[];
}

const ROOT = /^\/+|\/+$/g;
/** Segments of an entry or a route, groups and optional params dropped, a param as `:`. */
const segments = (path: string) =>
	path
		.split(/[?#]/)[0]
		.replace(ROOT, "")
		.split("/")
		.filter((s) => s && !/^\(.*\)$/.test(s) && !/^\[\[.*\]\]$/.test(s))
		.map((s) => (s.startsWith(":") || (s.startsWith("[") && s.endsWith("]")) ? ":" : s));
const key = (path: string) => `/${segments(path).join("/")}`;

function entryPaths(nav: CheckedNav): string[] {
	const out: string[] = [];
	const walk = (entry: Entry) => {
		const path = entry.path ?? entry.href;
		if (path !== undefined) {
			if (!/^[a-z][a-z0-9+.-]*:/i.test(path)) out.push(path);
		} else if (entry.items?.length) entry.items.forEach(walk);
		else if (entry.basePath !== undefined) out.push(entry.basePath);
	};
	const all = "modules" in nav ? [...nav.modules, ...(nav.screens ?? [])] : nav;
	(all as Entry[]).forEach(walk);
	return out;
}

/** Route key → its page file. Redirect-only routes and `[...rest]` fallbacks are not pages. */
function pages(routesDir: string): Map<string, string> {
	const fs = process.getBuiltinModule("node:fs");
	const files = fs.readdirSync(routesDir, { recursive: true, encoding: "utf8" });
	const out = new Map<string, string>();
	for (const raw of files) {
		const file = raw.replaceAll("\\", "/");
		const hit = /(^|\/)\+page(@[^./]*)?(\.server)?\.(svelte|ts|js)$/.exec(file);
		if (!hit || file.includes("[...")) continue;
		// A route with a `load` and no component only redirects or errors.
		if (hit[4] !== "svelte") continue;
		out.set(key(file.slice(0, hit.index)), `${routesDir}/${file}`);
	}
	return out;
}

/** An entry's segments lead to a route's: a param on either side takes any segment. */
const covers = (entry: string[], route: string[]) =>
	entry.every((s, i) => s === route[i] || (route[i] === ":" && i < route.length) || s === ":");

/**
 * Readable problems between the menu and the routes folder, `[]` when they agree. A route below an entry's path
 * belongs to that entry.
 *
 *   expect(checkNavRoutes(nav, "src/routes", { ignore: ["/p/[id]"] })).toEqual([]);
 */
export function checkNavRoutes(
	nav: CheckedNav,
	routesDir: string,
	{ ignore = [] }: CheckNavRoutesOptions = {}
): string[] {
	const skip = new Set(ignore.map(key));
	const routes = pages(routesDir);
	const entries = entryPaths(nav).map((path) => ({ path, parts: segments(path) }));
	const problems: string[] = [];
	for (const [route, file] of routes) {
		const parts = segments(route);
		const listed = entries.some(
			(e) =>
				e.parts.length <= parts.length &&
				// The home entry is the home page only: every route is below "/".
				(e.parts.length > 0 || parts.length === 0) &&
				covers(e.parts, parts)
		);
		if (!listed && !skip.has(route))
			problems.push(
				`${file} has no menu entry: add { path: "${route}", … } to a module, or ignore "${route}".`
			);
	}
	for (const { path, parts } of entries) {
		const found = [...routes.keys()].some((route) => {
			const r = segments(route);
			return r.length === parts.length && covers(parts, r);
		});
		if (!found && !skip.has(key(path)))
			problems.push(
				`The menu entry "${path}" has no page: add ${routesDir}${key(path).replace(/\/$/, "")}/+page.svelte or remove the entry.`
			);
	}
	return problems;
}
