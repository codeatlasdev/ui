/**
 * Which docs-site routes does a source file affect? Used by the Playwright route spec (viewport
 * sweep only on routes that render layout primitives or changed) and by `bun run test:changed`.
 *
 * The map is derived from source, never hand-kept:
 *   route  <- docs MDX (`site/src/content/docs/<slug>.mdx` -> `/docs/<slug>/`) or an Astro page
 *   MDX    <- imports demos (`~/demos/<group>/<name>/<Demo>.svelte`)
 *   demo   <- imports symbols from `@codeatlasdev/ui[/subpath]`
 *   symbol <- exported from a component folder (`packages/ui/src/lib/index.ts` and subpath barrels)
 * Anything that every page depends on (styles, tokens, theme, stores, the shared layout) selects all routes.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = join(ROOT, "site/src");
const LIB = join(ROOT, "packages/ui/src/lib");

/** Components whose job is layout: a page that renders one is audited at every in-between width. */
export const LAYOUT_PRIMITIVES = new Set([
	"Stack",
	"Flex",
	"Grid",
	"Box",
	"Container",
	"Section",
	"PageShell",
	"PageFrame",
	"AppShellLayout",
	"AppList",
	"AppForm",
	"AppSettings",
	"AuthLayout",
	"MobilePane",
	"StickyActions",
	"ResizablePanels",
	"KpiGrid",
	"CardGrid",
	"MediaGrid",
	"FormSection",
	"DocsShell",
]);

/** Changes under these paths can alter every page: select all routes. */
const GLOBAL = [
	/^packages\/ui\/src\/lib\/(styles|tokens|theme|stores|utils|actions|primitives)\//,
	/^packages\/ui\/src\/lib\/(index|theme-script|vite-plugin|astro|brand|types)\.ts$/,
	/^packages\/ui\/package\.json$/,
	/^site\/(astro\.config\.mjs|package\.json|svelte\.config\.js|playwright\.config\.ts)$/,
	/^site\/src\/(layouts|styles|lib|theme\.ts|content\.config\.ts|components\/(docs|site))\//,
	/^site\/src\/(theme|content\.config)\.ts$/,
	/^site\/tests\/(fixtures|routes|routes\.spec|routes\.axe\.spec|layout-audit|dist-html\.spec|timing-reporter|screenshot)\.(ts|css)$/,
	/^scripts\/route-impact\.ts$/,
	/^bun\.lock$/,
];

interface Lock {
	workspaces?: Record<string, Record<string, unknown>>;
	packages?: Record<string, unknown>;
}

/**
 * Does the change from lockfile text `before` to `after` reach a page? `bun.lock` is in GLOBAL because a
 * runtime dependency can change what every page renders; a change that only adds, bumps or drops a
 * workspace's `devDependencies` (a test tool) and leaves every other entry as it was cannot. Anything this
 * cannot read counts as reaching: a wrong "no" is a hole, a wrong "yes" is only a full sweep.
 */
export function lockReachesRuntime(before: string, after: string): boolean {
	const parse = (text: string): Lock | undefined => {
		try {
			// bun.lock is JSON with trailing commas.
			return JSON.parse(text.replace(/,(\s*[}\]])/g, "$1")) as Lock;
		} catch {
			return undefined;
		}
	};
	const a = parse(before);
	const b = parse(after);
	if (!a?.workspaces || !b?.workspaces) return true;
	const strip = (l: Lock) =>
		JSON.stringify(
			Object.fromEntries(
				Object.entries(l.workspaces ?? {}).map(([ws, def]) => [
					ws,
					Object.fromEntries(Object.entries(def).filter(([k]) => k !== "devDependencies")),
				])
			)
		);
	if (strip(a) !== strip(b)) return true;
	// Resolved packages: nothing may change or go away (a bumped runtime dependency changes its entry);
	// a dev tool only adds entries.
	const pa = a.packages ?? {};
	const pb = b.packages ?? {};
	return Object.entries(pa).some(
		([name, entry]) => JSON.stringify(pb[name]) !== JSON.stringify(entry)
	);
}

/**
 * Files that cannot change what a docs route renders or how it is checked: test files other than the
 * route harness, tooling, docs, CI and repo config. Everything else must map to a route (below) or it
 * counts as UNKNOWN and selects every route: a missed route is a silent hole, a full sweep is only time.
 */
const NO_ROUTE_IMPACT = [
	/\.md$/,
	/^(\.github|\.changeset|\.agents|\.vscode|docs)\//,
	/^(atlas(\.local)?\.yaml|llms\.txt|lefthook\.yml|biome\.json|bunfig\.toml|tsconfig\.json|\.editorconfig|\.gitignore|LICENSE|NOTICE|package\.json)$/,
	/^scripts\//,
	/^packages\/ui\/bin\//, // CLIs (codeatlas-ui, ca-ui-mcp): Node programs no page renders or imports
	/^packages\/ui\/tests\//,
	/^packages\/ui\/(vite\.config\.ts|svelte\.config\.js|tsconfig\.json|size-limit\.json|CHANGELOG\.md)$/,
	/\.(svelte\.test|vrt\.test|ssr\.test)\.ts$|\.test\.svelte$|__screenshots__\//,
	/^site\/functions\//,
	/^site\/tests\//,
];

/** A test or harness: it runs in a test, it is never rendered by a page or shipped (also under shared dirs). */
export const isTestFile = (f: string) =>
	/\.(svelte\.test|vrt\.test|ssr\.test)\.ts$|\.test\.svelte$|__screenshots__\//.test(f);

const walk = (dir: string, ext: RegExp, out: string[] = []): string[] => {
	if (!existsSync(dir)) return out;
	for (const name of readdirSync(dir)) {
		const full = join(dir, name);
		if (statSync(full).isDirectory()) walk(full, ext, out);
		else if (ext.test(name)) out.push(full);
	}
	return out;
};
/** `relative()` with `/` on every OS: routes, repo paths and git diffs all use it, never Windows' `\` (#1243). */
export const relPosix = (from: string, to: string) => relative(from, to).split(sep).join("/");
const rel = (p: string) => relPosix(ROOT, p);
const read = (p: string) => readFileSync(p, "utf8");

/**
 * `import { A, B as C } from "@codeatlasdev/ui/charts"` -> `A`, `B` plus `@charts` (the subpath, so a
 * change under `src/lib/charts/` finds its routes without a symbol table for every barrel).
 */
function uiSymbols(src: string): string[] {
	const out: string[] = [];
	for (const m of src.matchAll(
		/import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+["']@codeatlasdev\/ui(?:\/([a-z-]+))?[^"']*["']/g
	)) {
		if (m[2]) out.push(`@${m[2]}`);
		for (const part of m[1].split(",")) {
			const name = part
				.trim()
				.replace(/^type\s+/, "")
				.split(/\s+as\s+/)[0]
				.trim();
			if (name) out.push(name);
		}
	}
	return out;
}

/** exported name -> component folder (`components/<Folder>/`), from the package barrels. */
function symbolFolders(): Map<string, string> {
	const map = new Map<string, string>();
	const barrels = [join(LIB, "index.ts"), ...walk(LIB, /^index\.ts$/)];
	for (const file of new Set(barrels)) {
		const src = read(file);
		for (const m of src.matchAll(/export\s+(?:type\s+)?\{([^}]*)\}\s+from\s+["']([^"']+)["']/g)) {
			const target = join(dirname(file), m[2]);
			const folder = rel(target).match(/components\/([^/]+)\//)?.[1];
			if (!folder) continue;
			for (const part of m[1].split(",")) {
				const name = part
					.trim()
					.replace(/^type\s+/, "")
					.split(/\s+as\s+/)
					.pop()
					?.trim();
				if (name) map.set(name, folder);
			}
		}
	}
	return map;
}

export interface RouteImpact {
	/** route -> package symbols its demos/page use */
	symbols: Map<string, Set<string>>;
	/** route -> repo-relative source files it is built from (MDX, demos, page, templates) */
	files: Map<string, Set<string>>;
	/** symbol -> component folder */
	folders: Map<string, string>;
	/** component folders the site's own shell code (layouts, docs shell, site chrome) renders on every page */
	globalFolders: Set<string>;
	/** subpath entries (`@seo`, `@kit`…) the site's own shell imports: on every page */
	globalSubpaths: Set<string>;
}

const docRoute = (mdx: string) =>
	`/docs/${relPosix(join(SITE, "content/docs"), mdx)
		.replace(/\.mdx$/, "")
		.replace(/(^|\/)index$/, "")}/`.replace("//", "/");

/** Astro page -> route (`pages/templates/app/users/index.astro` -> `/templates/app/users/`). */
const pageRoute = (page: string) =>
	`/${relPosix(join(SITE, "pages"), page)
		.replace(/\.astro$/, "")
		.replace(/(^|\/)index$/, "")}/`.replace("//", "/");

/** The numbered demos (`src/demos/catalog.ts`), the single source of the `#NNN` ids. */
function demoCatalog(): { id: string; path: string }[] {
	return [
		...read(join(SITE, "demos/catalog.ts")).matchAll(/\{\s*id:\s*"(\d+)",\s*path:\s*"([^"]+)"/g),
	].map((m) => ({ id: m[1], path: m[2] }));
}

/** Gallery page items (`page-*`): the slugs of `PAGE_SPECS` in `site/src/lib/gallery-items.ts`. */
const GALLERY_PAGE_ITEMS: string[] = [
	...read(join(SITE, "lib/gallery-items.ts")).matchAll(/^\t\{\s*\n\t\tslug: "([^"]+)"/gm),
].map((m) => `page-${m[1]}`);

/**
 * The item pages that stand for all of them when the shared viewer chrome (or a component the viewer renders)
 * changes: every `/gallery/<id>/` is the same header, width bar, stage frame and pager around a demo, and a
 * demo's own content is audited by its docs route and by its own item when it changes. One static demo, one
 * motion demo, one demo taller than the stage (a scrolling frame), one narrow control row and two whole pages
 * (an app page in an iframe, a plain template).
 */
export const GALLERY_REPRESENTATIVES = [
	"001",
	"172",
	"325",
	"962",
	"page-app-dashboard",
	"page-auth-sign-in",
];

/**
 * The pages `site/tests/pages.visual.spec.ts` captures at the viewport: the landing, the templates and the theme
 * editor. Every docs page is a stack of component demos that the component baselines already compare one by one, and
 * the layout audit checks their geometry on every route. The land gate rebuilds exactly these when a diff reaches one
 * (`test-changed.ts`), and the spec imports the same list (#651).
 */
export const VISUAL_ROUTES = [
	"/",
	"/templates/",
	"/templates/app/dashboard/",
	"/templates/auth/sign-in/",
	"/theme/",
];

/**
 * `/atlas/<slug>/` is one template (`pages/atlas/[slug].astro`) over every term of the atlas, so the land gate
 * audits the pages that stand for all of them, and so does the release sweep (`test:routes`, #613); the HTML checks read every one (#595): a term with sources and style
 * pages, a historical term without a style page, and the longest slug (wrapping).
 */
export const ATLAS_REPRESENTATIVES = ["brutalism", "bauhaus", "personal-operating-system-ui"];

/**
 * The docs routes that stand for all of them when a shared change (a stylesheet, a token, a primitive) reaches every
 * page (#598). Every docs page is the same shell around its own MDX and demos, so what can differ between two pages is
 * the set of components they render: a greedy set cover keeps the fewest routes that still render every component
 * folder and every subpath (`@charts`, `@map`...) some docs route renders. A route that renders nothing from the package
 * (prose only) is kept, since only the shell covers it and the shell is the thing that changed. Ties break on the route
 * name, so two runs audit the same pages. The release (`test:routes`) audits every docs route.
 */
export function docsRepresentatives(impact: RouteImpact): string[] {
	const tokens = (route: string) =>
		new Set(
			[...(impact.symbols.get(route) ?? [])].map((s) =>
				s.startsWith("@") ? s : (impact.folders.get(s) ?? s)
			)
		);
	const docs = [...impact.files.keys()].filter((r) => r.startsWith("/docs/")).sort();
	const kept = docs.filter((r) => tokens(r).size === 0);
	const left = new Set(docs.flatMap((r) => [...tokens(r)]));
	const rest = docs.filter((r) => tokens(r).size > 0);
	while (left.size) {
		let best = "";
		let gain = 0;
		for (const r of rest) {
			const n = [...tokens(r)].filter((t) => left.has(t)).length;
			if (n > gain) {
				best = r;
				gain = n;
			}
		}
		kept.push(best);
		for (const t of tokens(best)) left.delete(t);
	}
	return kept.sort();
}

/**
 * The routes each changed file maps to on its own, ignoring the files that select everything. `select` stops at the
 * first file that does, so a diff of a stylesheet and an MDX page reports `all` and loses the page; the land gate thins
 * a full sweep to representatives and must still audit the page that changed.
 */
export function ownRoutes(changed: string[], impact = currentImpact()): string[] {
	const out = new Set<string>();
	for (const f of changed) {
		const one = select([f], impact);
		if (!one.all) for (const r of one.routes) out.add(r);
	}
	return [...out].sort();
}

// The map scans the site's sources (~90 ms); a process asks for it many times (widenedBecause, resolveBudget, one
// select per changed file) over files that do not change while it runs. Under load the rebuilds added up past a
// unit test's 5 s timeout (#1453). `buildImpact()` still reads the tree afresh.
let cachedImpact: RouteImpact | undefined;
const currentImpact = () => (cachedImpact ??= buildImpact());

export function buildImpact(): RouteImpact {
	const symbols = new Map<string, Set<string>>();
	const files = new Map<string, Set<string>>();
	const bucket = (map: Map<string, Set<string>>, route: string) => {
		const set = map.get(route) ?? new Set<string>();
		map.set(route, set);
		return set;
	};
	const add = (route: string, file: string, src: string) => {
		bucket(files, route).add(rel(file));
		for (const s of uiSymbols(src)) bucket(symbols, route).add(s);
	};
	const demoFile = (spec: string) => join(SITE, spec.replace(/^~\//, ""));

	for (const mdx of walk(join(SITE, "content/docs"), /\.mdx$/)) {
		const route = docRoute(mdx);
		const src = read(mdx);
		add(route, mdx, src);
		for (const m of src.matchAll(/from\s+["'](~\/demos\/[^"']+\.svelte)["']/g)) {
			const file = demoFile(m[1]);
			if (existsSync(file)) add(route, file, read(file));
		}
	}
	// Astro pages pull their islands (landing, theme, gallery, templates) in through relative `~/` imports.
	const seen = new Set<string>();
	const followImports = (route: string, file: string) => {
		if (seen.has(`${route}|${file}`) || !existsSync(file)) return;
		seen.add(`${route}|${file}`);
		const src = read(file);
		add(route, file, src);
		for (const m of src.matchAll(/(?:from|import)\s+["'](~\/[^"']+\.(?:svelte|astro|ts))["']/g))
			if (!m[1].includes("/pages/")) followImports(route, demoFile(m[1]));
		// The changelog's scenes and figures import each other and `./scenes` by relative path.
		if (rel(file).includes("/components/changelog/"))
			for (const m of src.matchAll(/(?:from|import)\s+["'](\.{1,2}\/[^"']+)["']/g)) {
				const target = join(dirname(file), m[1]);
				const found = [target, `${target}.astro`, `${target}.ts`, join(target, "index.ts")].find(
					(c) => existsSync(c) && statSync(c).isFile()
				);
				if (found) followImports(route, found);
			}
	};
	for (const page of walk(join(SITE, "pages"), /\.astro$/)) {
		const at = rel(page);
		if (
			at.includes("[...slug]") ||
			at.includes("/llms/") ||
			at.includes("/gallery/[id]") ||
			at.includes("/changelog/[version]")
		)
			continue;
		followImports(pageRoute(page), page);
	}
	// `/changelog/<version>/` is one real route per release. A post is its MDX plus the demos, scenes and components it
	// pulls in; the generated data file and the page template belong to the version (or to all of them).
	const releasePage = join(SITE, "pages/changelog/[version].astro");
	const versions = [
		...walk(join(SITE, "content/changelog"), /\.mdx$/).map((f) =>
			relative(join(SITE, "content/changelog"), f).replace(/\.mdx$/, "")
		),
		...walk(join(SITE, "data/changelog"), /\.json$/).map((f) =>
			relative(join(SITE, "data/changelog"), f).replace(/\.json$/, "")
		),
	];
	const listed = [
		...read(join(ROOT, "packages/ui/CHANGELOG.md")).matchAll(/^## (\d+\.\d+\.\d+[^\s]*)\s*$/gm),
	].map((m) => m[1]);
	for (const version of new Set([...versions, ...listed])) {
		const route = `/changelog/${version}/`;
		followImports(route, releasePage);
		const data = join(SITE, "data/changelog", `${version}.json`);
		if (existsSync(data)) bucket(files, route).add(rel(data));
		const post = join(SITE, "content/changelog", `${version}.mdx`);
		if (!existsSync(post)) continue;
		const src = read(post);
		add(route, post, src);
		for (const m of src.matchAll(/from\s+["'](~\/[^"']+\.(?:svelte|astro|ts))(?:\?raw)?["']/g)) {
			const file = demoFile(m[1]);
			if (existsSync(file)) followImports(route, file);
		}
	}
	// `/gallery/<id>/` is one real route per item (the template route is not one). An item is its demo plus
	// the viewer chrome every item shares, so a demo selects exactly its item and the chrome selects the
	// representatives (GALLERY_REPRESENTATIVES), never all ~400.
	const viewer = join(SITE, "pages/gallery/[id].astro");
	for (const { id, path } of demoCatalog()) {
		const route = `/gallery/${id}/`;
		followImports(route, viewer);
		const file = join(SITE, "demos", `${path}.svelte`);
		if (existsSync(file)) add(route, file, read(file));
	}
	for (const id of GALLERY_PAGE_ITEMS) followImports(`/gallery/${id}/`, viewer);
	// A package component rendered by the site's own shell (not by a demo) is on every page.
	const folders = symbolFolders();
	const globalFolders = new Set<string>();
	const globalSubpaths = new Set<string>();
	const shell = [
		...walk(join(SITE, "layouts"), /\.(astro|svelte|ts)$/),
		...walk(join(SITE, "lib"), /\.(astro|svelte|ts)$/),
		...walk(join(SITE, "components/docs"), /\.(astro|svelte|ts)$/),
		...walk(join(SITE, "components/site"), /\.(astro|svelte|ts)$/),
	];
	for (const file of shell)
		for (const sym of uiSymbols(read(file))) {
			if (sym.startsWith("@")) globalSubpaths.add(sym);
			const folder = folders.get(sym);
			if (folder) globalFolders.add(folder);
		}
	return { symbols, files, folders, globalFolders, globalSubpaths };
}

const isItem = (route: string) => /^\/gallery\/[^/]+\/$/.test(route);

/**
 * A change that reaches the gallery through shared code (a component, the viewer chrome) selects the
 * representative items, not every item: they are the same chrome around different demos.
 */
function representatives(routes: string[]): string[] {
	const items = routes.filter(isItem);
	const rest = routes.filter((r) => !isItem(r));
	return items.length ? [...rest, ...GALLERY_REPRESENTATIVES.map((id) => `/gallery/${id}/`)] : rest;
}

/** Routes whose source is `file` (a docs MDX, a demo, a page, a template). A demo keeps its exact item. */
function routesOfSite(impact: RouteImpact, file: string): string[] {
	const routes = [...impact.files].filter(([, fs]) => fs.has(file)).map(([r]) => r);
	return file.startsWith("site/src/demos/") ? routes : representatives(routes);
}

/** Routes that use a symbol exported from `components/<folder>/`. */
function routesOfFolder(impact: RouteImpact, folder: string): string[] {
	const names = new Set([...impact.folders].filter(([, f]) => f === folder).map(([n]) => n));
	return representatives(
		[...impact.symbols].filter(([, s]) => [...s].some((n) => names.has(n))).map(([r]) => r)
	);
}

export interface Selection {
	/** every route: a changed file can alter every page, or the map does not know the file */
	all: boolean;
	/** why `all` (empty otherwise): the file and the rule */
	reason: string;
	routes: string[];
	/** why each route was chosen: route -> changed file */
	why: Map<string, string>;
	/** changed component folders (for the VRT selection) */
	folders: Set<string>;
}

/**
 * Routes affected by `changed` (repo-relative paths). Fails safe: a file under a shared path, a
 * component the site shell renders on every page, or a file the map does not recognise selects ALL
 * routes, and says which file and why.
 */
export function select(changed: string[], impact = currentImpact()): Selection {
	const why = new Map<string, string>();
	const folders = new Set<string>();
	const pick = (routes: string[], file: string) => {
		for (const r of routes) if (!why.has(r)) why.set(r, file);
	};
	const everything = (file: string, reason: string): Selection => ({
		all: true,
		reason: `${file}: ${reason}`,
		routes: [],
		why: new Map(),
		folders,
	});
	for (const f of changed) {
		if (isTestFile(f)) {
			const own = f.match(/^packages\/ui\/src\/lib\/components\/([^/]+)\//);
			if (own) folders.add(own[1]);
			continue;
		}
		if (GLOBAL.some((re) => re.test(f))) return everything(f, "shared by every page");
		const comp = f.match(/^packages\/ui\/src\/lib\/components\/([^/]+)\//);
		if (comp) {
			folders.add(comp[1]);
			if (NO_ROUTE_IMPACT.some((re) => re.test(f))) continue;
			if (impact.globalFolders.has(comp[1]))
				return everything(f, `${comp[1]} is rendered by the site shell on every page`);
			pick(routesOfFolder(impact, comp[1]), f);
			continue;
		}
		const sub = f.match(/^packages\/ui\/src\/lib\/(charts|map|forms|seo|kit|i18n|testing)\//);
		if (sub) {
			// A subpath the site's own layout imports (`seo`: every page's head) reaches every page.
			if (impact.globalSubpaths.has(`@${sub[1]}`))
				return everything(f, `${sub[1]} is imported by the site shell on every page`);
			pick(
				[...impact.symbols].filter(([, s]) => s.has(`@${sub[1]}`)).map(([r]) => r),
				f
			);
			continue;
		}
		if (NO_ROUTE_IMPACT.some((re) => re.test(f))) continue;
		if (/^site\/src\//.test(f)) {
			const routes = routesOfSite(impact, f);
			if (!routes.length) return everything(f, "no route is built from this site file");
			pick(routes, f);
			continue;
		}
		return everything(f, "not a file the route map knows");
	}
	return { all: false, reason: "", routes: [...why.keys()].sort(), why, folders };
}

/** Routes the viewport sweep covers: layout primitives, templates/landing/theme (composed pages), changed. */
export function sweepRoutes(all: string[], changed: string[] = []): Set<string> {
	const impact = buildImpact();
	const out = new Set<string>();
	for (const r of all) {
		const used = impact.symbols.get(r);
		if (!r.startsWith("/docs/") || (used && [...used].some((s) => LAYOUT_PRIMITIVES.has(s))))
			out.add(r);
	}
	const sel = select(changed, impact);
	if (sel.all) for (const r of all) out.add(r);
	else for (const r of sel.routes) out.add(r);
	return out;
}
