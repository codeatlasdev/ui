import { devWarn } from "./dev-warn.js";

/** The "+" of a route: a link to the screen that creates one. */
export interface RouteCreate {
	label: string;
	href: string;
	/** Shows the action only while true (permission, plan, feature flag). A function is read on every call, so it can read `$state`. Default true. */
	can?: boolean | (() => boolean);
}

export interface RouteEntry<Mode extends string = string> {
	/** Header, breadcrumb and palette label. A function receives the `:params` of the matched path. */
	title: string | ((params: Readonly<Record<string, string>>) => string);
	/** Logical parent: another key of the map (params allowed, filled from the matched path). Back goes here. */
	parent?: string;
	/** Root of a bottom-nav tab: Back is never shown on it, and tab memory returns to it. */
	tab?: boolean;
	/** The app's own classification of the screen (workspace, social, settings…). Read back with `routes.mode(path)`. */
	mode?: Mode;
	create?: RouteCreate;
}

export type RouteMap<Mode extends string = string> = Record<string, RouteEntry<Mode>>;

export interface ResolvedRoute<Mode extends string = string> {
	/** The path as asked, without query, hash or trailing slash. */
	path: string;
	/** The key of the map that matched. */
	pattern: string;
	params: Readonly<Record<string, string>>;
	title: string;
	parent?: string;
	tab: boolean;
	mode?: Mode;
	/** Only when `can` is true. */
	create?: { label: string; href: string };
}

/** A palette command (`CommandPalette` `commands`) for a route. */
export interface RouteCommand {
	id: string;
	label: string;
	run: () => void;
}

export interface Routes<Mode extends string = string> {
	/** The route for `path`, or `undefined` (and a dev warning, once per path) when the map has no entry. */
	at(path: string): ResolvedRoute<Mode> | undefined;
	title(path: string): string | undefined;
	parent(path: string): string | undefined;
	mode(path: string): Mode | undefined;
	/** The "+" of the route, only while its `can` is true. */
	create(path: string): { label: string; href: string } | undefined;
	/** Paths of the routes marked `tab`, in map order (static ones: a tab root has no params). */
	tabs(): string[];
	/** The tab root `path` lives under (itself, or the nearest ancestor marked `tab`). */
	tabRoot(path: string): string | undefined;
	/** Back belongs on every route that has a parent and is not a tab root. */
	showsBack(path: string): boolean;
	/** Ancestors from the top down, ending with `path` itself: the items of a breadcrumb. */
	trail(path: string): { path: string; title: string }[];
	/** Every static route as a palette command that calls `go(path)`. */
	commands(go: (path: string) => void): RouteCommand[];
}

const clean = (path: string): string => {
	const bare = path.split(/[?#]/, 1)[0];
	return bare.length > 1 && bare.endsWith("/") ? bare.slice(0, -1) : bare || "/";
};
const segments = (path: string): string[] => (path === "/" ? [] : path.slice(1).split("/"));

/**
 * One table for what the app says about each screen: title, logical parent, tab root, mode and the
 * "+" action. The mobile header (`AppShellLayout` `routes` + `RouteHeader`), `useBreadcrumbs(routes)`,
 * the palette (`routes.commands`), Back (`appBack`) and tab memory read it, so a title changes once.
 *
 *   const routes = defineRoutes({
 *     '/propostas': { title: 'Propostas', tab: true, create: { label: 'Nova', href: '/propostas/nova', can: canCreate } },
 *     '/propostas/:id': { title: (p) => `Proposta ${p.id}`, parent: '/propostas' },
 *   });
 *
 * A literal key wins over a `:param` one. A path with no entry warns in development.
 */
export function defineRoutes<Mode extends string = string>(map: RouteMap<Mode>): Routes<Mode> {
	const compiled = Object.entries(map).map(([pattern, entry], order) => {
		const parts = segments(pattern);
		return {
			pattern,
			entry,
			parts,
			order,
			statics: parts.filter((p) => !p.startsWith(":")).length,
		};
	});
	for (const { pattern, entry } of compiled)
		if (entry.parent !== undefined && !(entry.parent in map))
			devWarn(
				`routes:parent:${pattern}`,
				`route "${pattern}" has parent "${entry.parent}", which is not a key of the route map.`
			);

	function match(path: string): ResolvedRoute<Mode> | undefined {
		const parts = segments(path);
		let best: { c: (typeof compiled)[number]; params: Record<string, string> } | undefined;
		for (const c of compiled) {
			if (c.parts.length !== parts.length) continue;
			const params: Record<string, string> = {};
			const hit = c.parts.every((p, i) => {
				if (!p.startsWith(":")) return p === parts[i];
				params[p.slice(1)] = parts[i];
				return true;
			});
			if (!hit) continue;
			if (!best || c.statics > best.c.statics) best = { c, params };
		}
		if (!best) return undefined;
		const { entry, pattern } = best.c;
		const { params } = best;
		const create = entry.create;
		const can = create && (typeof create.can === "function" ? create.can() : (create.can ?? true));
		return {
			path,
			pattern,
			params,
			title: typeof entry.title === "function" ? entry.title(params) : entry.title,
			parent: entry.parent?.replace(/:(\w+)/g, (m, k: string) => params[k] ?? m),
			tab: entry.tab === true,
			mode: entry.mode,
			create: create && can ? { label: create.label, href: create.href } : undefined,
		};
	}

	function at(path: string): ResolvedRoute<Mode> | undefined {
		const p = clean(path);
		const hit = match(p);
		if (!hit)
			devWarn(`routes:missing:${p}`, `no route registered for "${p}": add it to defineRoutes().`);
		return hit;
	}

	/** `path`, its parent, and so on up; stops at a missing entry or a cycle. */
	function chain(path: string): ResolvedRoute<Mode>[] {
		const out: ResolvedRoute<Mode>[] = [];
		const seen = new Set<string>();
		for (let p: string | undefined = clean(path); p !== undefined && !seen.has(p); ) {
			seen.add(p);
			const r: ResolvedRoute<Mode> | undefined = out.length === 0 ? at(p) : match(p);
			if (!r) break;
			out.push(r);
			p = r.parent && clean(r.parent);
		}
		return out;
	}

	const staticRoutes = compiled.filter((c) => !c.parts.some((p) => p.startsWith(":")));
	return {
		at,
		title: (path) => at(path)?.title,
		parent: (path) => at(path)?.parent,
		mode: (path) => at(path)?.mode,
		create: (path) => at(path)?.create,
		tabs: () => staticRoutes.filter((c) => c.entry.tab).map((c) => c.pattern),
		tabRoot: (path) => chain(path).find((r) => r.tab)?.path,
		showsBack: (path) => {
			const r = at(path);
			return !!r && !r.tab && r.parent !== undefined;
		},
		trail: (path) =>
			chain(path)
				.reverse()
				.map(({ path: p, title }) => ({ path: p, title })),
		commands: (go) =>
			staticRoutes.flatMap(({ pattern, entry }) =>
				typeof entry.title === "string"
					? [{ id: pattern, label: entry.title, run: () => go(pattern) }]
					: []
			),
	};
}

/** What the app knows when Back is pressed. */
export interface BackState {
	/** A modal layer was open (and has just been asked to close). */
	overlay: boolean;
	/** In-app steps the user can go back (`navigationDepth()` in the kit). */
	depth: number;
	/** The declared parent of the current route. */
	parent?: string;
}

export type BackAction =
	| { kind: "overlay" }
	| { kind: "history" }
	| { kind: "parent"; to: string }
	| { kind: "none" };

/**
 * The one decision behind Back: close the overlay (the URL does not change), else step back through the
 * app's own history, else go to the declared parent (a deep link, a reload), else nothing.
 */
export function decideBack({ overlay, depth, parent }: BackState): BackAction {
	if (overlay) return { kind: "overlay" };
	if (depth > 0) return { kind: "history" };
	return parent === undefined ? { kind: "none" } : { kind: "parent", to: parent };
}
