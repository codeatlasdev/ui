// Which routes of the app a change touches (#1810): `codeatlas-ui routes --changed`, and the pages the stop hook
// audits. A SvelteKit page (`src/routes/**/+page.*`) is its route, a layout is every page under it, an Astro page
// (`src/pages/**`) is its route, and any other source file is the pages that import it, through relative,
// `$lib/` and `#lib/` imports. A route with a parameter (`[id]`) has no URL of its own: it is left out with a note.
import { dirname, join, normalize } from "node:path";

/** The most routes listed; the rest are counted in a note. */
export const ROUTES_CAP = 10;

export interface ChangedRoutes {
	routes: string[];
	notes: string[];
}

const KIT = /^src\/routes\/(?:(.*)\/)?\+(page|layout)(?:\.server)?\.(?:svelte|ts|js)$/;
const ASTRO = /^src\/pages\/(.+)\.(?:astro|md|mdx)$/;
/** The app's source files the route map reads. */
export const SOURCE = /^src\/.*\.(?:svelte|ts|js|astro|mdx?)$/;
const EXT = ["", ".svelte", ".ts", ".js", ".astro", "/index.ts", "/index.js", "/index.svelte"];

/** The page file's route (a parameter kept, `/orders/[id]`), `undefined` for a file that is not a page. */
function routeOf(file: string): string | undefined {
	const kit = KIT.exec(file);
	const astro = ASTRO.exec(file);
	const path = kit?.[2] === "page" ? (kit[1] ?? "") : astro?.[1]?.replace(/(^|\/)index$/, "");
	if (path === undefined) return undefined;
	const segs = path.split("/").filter((s) => s && !/^\(.*\)$/.test(s));
	if (segs.some((s) => s.startsWith("_"))) return undefined; // an Astro partial
	return `/${segs.join("/")}`;
}

/** The files `from` imports, among `files`. */
function importsOf(from: string, source: string, files: Set<string>): string[] {
	const out: string[] = [];
	for (const m of source.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)["']([^"']+)["']/g)) {
		const spec = m[1] as string;
		const base = spec.startsWith(".")
			? normalize(join(dirname(from), spec))
			: /^[$#]lib(\/|$)/.test(spec)
				? `src/lib${spec.slice(4)}`
				: null;
		if (base === null) continue;
		const stem = base.replace(/\.js$/, "");
		const hit = [...EXT.map((e) => base + e), ...EXT.map((e) => stem + e)].find((f) =>
			files.has(f)
		);
		if (hit) out.push(hit);
	}
	return out;
}

/**
 * The routes that `changed` touches. `files` is every source file of the app and `read` returns one's text, both
 * relative to the app's folder.
 */
export function routesForChanged(
	changed: readonly string[],
	files: readonly string[],
	read: (file: string) => string,
	/** Astro's `trailingSlash: "always"`: a route other than `/` ends in `/`. */
	slash = false,
	/** `audit --all` (#2611): no cap, and the pages with no address of their own go here. */
	every?: { skipped: string[] }
): ChangedRoutes {
	const all = new Set(files.filter((f) => SOURCE.test(f)));
	const importers = new Map<string, string[]>();
	for (const f of all)
		for (const dep of importsOf(f, read(f), all))
			importers.set(dep, [...(importers.get(dep) ?? []), f]);
	const pages = [...all].filter((f) => routeOf(f) !== undefined);
	const hit = new Set<string>();
	const seen = new Set<string>();
	const queue = changed.filter((f) => SOURCE.test(f));
	while (queue.length) {
		const f = queue.shift() as string;
		if (seen.has(f)) continue;
		seen.add(f);
		const kit = KIT.exec(f);
		if (routeOf(f) !== undefined) hit.add(f);
		else if (kit?.[2] === "layout") {
			const under = kit[1] ? `src/routes/${kit[1]}/` : "src/routes/";
			for (const p of pages) if (p.startsWith(under)) hit.add(p);
		} else queue.push(...(importers.get(f) ?? []));
	}
	const notes: string[] = [];
	const routes = new Set<string>();
	for (const p of [...hit].sort()) {
		const r = routeOf(p);
		if (r === undefined) continue;
		if (r.includes("[")) {
			notes.push(`${p} has a parameter in its path: audit it with a real URL`);
			every?.skipped.push(r);
		} else if (every && /^\/(404|500)$/.test(r)) every.skipped.push(r); // an error page answers with its status
		else routes.add(slash && r !== "/" ? `${r}/` : r);
	}
	const sorted = [...routes].sort();
	if (every) return { routes: sorted, notes };
	if (sorted.length > ROUTES_CAP) notes.push(`${sorted.length - ROUTES_CAP} more routes left out`);
	return { routes: sorted.slice(0, ROUTES_CAP), notes };
}
