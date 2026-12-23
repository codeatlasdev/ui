import { readFile } from "node:fs/promises";
import { posix } from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

/** One component Astro hydrates, as its compiler records it in `meta.astro`. MDX writes `exportName: "*"`. */
interface AstroComponent {
	exportName: string;
	localName: string;
	specifier: string;
	resolvedPath: string;
}
interface AstroMeta {
	hydratedComponents: AstroComponent[];
	clientOnlyComponents: AstroComponent[];
}

/** The folder this package runs from (`dist/`, or `src/lib/` in its own repository), with `/` on every system. */
const PACKAGE = fileURLToPath(new URL("../../", import.meta.url)).replaceAll("\\", "/");

/** What Astro's compiler writes beside each island, in `.astro` and in `.mdx`. */
const ISLAND = /"client:component-path": "([^"]+)",(\s*)"client:component-export": "([^"]+)"/g;

const COMPONENT = /export\s*\{\s*default as (\w+)[^}]*\}\s*from\s*["'](\.[^"']+\.svelte)["']/g;

/** Component name to its `.svelte` file, read from the source of an entry (`index.js`) of this package. */
export function componentFiles(source: string, entry: string): Map<string, string> {
	const folder = posix.dirname(entry);
	return new Map(
		[...source.matchAll(COMPONENT)].map(([, name, path]) => [name, posix.join(folder, path)])
	);
}

/**
 * Points each island at the component's own file: `code` is a compiled page, `meta` what Astro recorded for it, and
 * `entries` maps an import path to the components behind it. `null` when the page hydrates none of them.
 */
export function ownIslandFiles(
	code: string,
	meta: AstroMeta,
	entries: ReadonlyMap<string, ReadonlyMap<string, string>>
): { code: string; meta: AstroMeta } | null {
	/** Per import path: the files its islands now use, and whether one of them still needs the entry. */
	const moved = new Map<string, { files: Map<string, string>; kept: boolean }>();
	const out = code.replace(ISLAND, (island, path: string, space: string, name: string) => {
		const components = entries.get(path);
		if (!components) return island;
		const use = moved.get(path) ?? { files: new Map(), kept: false };
		moved.set(path, use);
		const file = components.get(name);
		if (!file) {
			use.kept = true;
			return island;
		}
		use.files.set(name, file);
		return `"client:component-path": ${JSON.stringify(file)},${space}"client:component-export": "default"`;
	});
	if (![...moved.values()].some((use) => use.files.size)) return null;

	const own = (list: AstroComponent[]): AstroComponent[] =>
		list.flatMap((component) => {
			const use = moved.get(component.resolvedPath);
			if (!use) return [component];
			// `resolvedPath` is a URI there: Astro decodes it.
			const at = (file: string) => ({
				...component,
				exportName: "default",
				specifier: file,
				resolvedPath: encodeURI(file),
			});
			if (component.exportName !== "*") {
				const file = use.files.get(component.exportName);
				return [file ? at(file) : component];
			}
			return [...[...use.files.values()].map(at), ...(use.kept ? [component] : [])];
		});
	return {
		code: out,
		meta: {
			...meta,
			hydratedComponents: own(meta.hydratedComponents),
			clientOnlyComponents: own(meta.clientOnlyComponents),
		},
	};
}

/**
 * `<CopyButton client:load>` with `CopyButton` imported from the package root sent the whole package to the browser, on
 * every page of the app: Astro makes the imported module the entry of the island, and an entry keeps all its exports.
 * Here the island gets the file of its component instead.
 */
export function islandFiles(): Plugin {
	const read = new Map<string, Promise<Map<string, string>>>();
	return {
		name: "@codeatlasdev/ui:islands",
		enforce: "post",
		transform: {
			filter: { id: /\.(astro|mdx)$/ },
			async handler(code, id) {
				const meta = this.getModuleInfo(id)?.meta?.astro as AstroMeta | undefined;
				if (!meta) return null;
				const entries = new Map<string, Map<string, string>>();
				for (const [, path] of code.matchAll(ISLAND)) {
					if (entries.has(path) || path.endsWith(".svelte")) continue;
					const entry = (await this.resolve(path, id))?.id.split("?")[0];
					if (!entry?.startsWith(PACKAGE)) continue;
					const files =
						read.get(entry) ?? readFile(entry, "utf8").then((s) => componentFiles(s, entry));
					read.set(entry, files);
					entries.set(path, await files);
				}
				const own = ownIslandFiles(code, meta, entries);
				// Only strings inside a line change, so the map of the previous step still holds.
				return own && { code: own.code, map: null, meta: { astro: own.meta } };
			},
		},
	};
}
