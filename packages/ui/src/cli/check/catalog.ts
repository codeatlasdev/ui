import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { stablePartNames } from "../../lib/testing/parts.ts";

/** The package name every check looks for in an import. */
export const PACKAGE = "@codeatlasdev/ui";

/**
 * The slice of a `components.json` component the check reads. The generated file is the contract; the build
 * scripts that write it are not imported here, so the package's own type check never reaches them.
 */
export interface CatalogComponent {
	name: string;
	import: string;
	props: { name: string }[];
	snippets: { name: string }[];
	/** Tags the remaining attributes go to (#1066); absent: none. */
	rest?: string[];
}

/** What the static check knows about the library: the manifest, the entry points and the stable parts. */
export interface Catalog {
	/** Components by `<entry point>#<name>`. */
	components: Map<string, CatalogComponent>;
	/** Every name an entry point exports (components, functions, stores, types), by import specifier. */
	exportsAt: Map<string, Set<string>>;
	/** The entry points that export a name. */
	homes: Map<string, string[]>;
	/** Entry points of `package.json` `exports` as import specifiers, with `*` patterns as regular expressions. */
	entries: { exact: Set<string>; patterns: RegExp[] };
	/** `.ca-*` names an app may select: the stable parts and the utility classes. */
	stableParts: Set<string>;
	/** A stable part to the component that owns it. */
	partOwner: Map<string, string>;
}

export interface CatalogInput {
	manifest: {
		components: CatalogComponent[];
		exports: { name: string; import: string }[];
		/** Import specifier to every name that entry point exports (`entryNames` of `components.json`). */
		entryNames?: Record<string, string[]>;
	};
	/** `parts.json`. */
	parts: { components: { name: string; parts: { name: string; stable: boolean }[] }[] };
	/** Keys of `package.json` `exports`: `.`, `./charts`, `./styles/presets/*.css`. */
	packageExports: readonly string[];
	/** The text of `styles/utilities.css`: its `.ca-*` classes are public ("available to every app"), not parts. */
	utilitiesCss?: string;
}

const key = (spec: string, name: string) => `${spec}#${name}`;

/** Builds the lookups from the generated manifest; pure, so a test can hand it a small one. */
export function buildCatalog({
	manifest,
	parts,
	packageExports,
	utilitiesCss = "",
}: CatalogInput): Catalog {
	const components = new Map<string, CatalogComponent>();
	const exportsAt = new Map<string, Set<string>>();
	const homes = new Map<string, string[]>();
	const add = (spec: string, name: string) => {
		const names = exportsAt.get(spec) ?? new Set<string>();
		exportsAt.set(spec, names);
		if (names.has(name)) return;
		names.add(name);
		homes.set(name, [...(homes.get(name) ?? []), spec]);
	};
	for (const c of manifest.components) {
		components.set(key(c.import, c.name), c);
		add(c.import, c.name);
	}
	for (const e of manifest.exports) add(e.import, e.name);
	for (const [spec, names] of Object.entries(manifest.entryNames ?? {}))
		for (const name of names) add(spec, name);

	const entries = { exact: new Set<string>(), patterns: [] as RegExp[] };
	for (const k of packageExports) {
		const spec = k === "." ? PACKAGE : `${PACKAGE}/${k.slice(2)}`;
		if (spec.includes("*"))
			entries.patterns.push(
				new RegExp(`^${spec.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace("*", ".+")}$`)
			);
		else entries.exact.add(spec);
	}

	const partOwner = new Map<string, string>();
	for (const c of parts.components)
		for (const p of c.parts) if (p.stable && !partOwner.has(p.name)) partOwner.set(p.name, c.name);
	const stableParts = stablePartNames(parts);
	for (const m of utilitiesCss.matchAll(/\.(ca-[A-Za-z0-9_-]+)/g)) stableParts.add(m[1]);
	return { components, exportsAt, homes, entries, stableParts, partOwner };
}

/** The component `name` imported from `spec`, when the manifest has it. */
export const componentAt = (
	catalog: Catalog,
	spec: string,
	name: string
): CatalogComponent | undefined => catalog.components.get(key(spec, name));

/** Whether `spec` is `@codeatlasdev/ui` or an entry point its `exports` lists. */
export const isEntryPoint = ({ entries }: Catalog, spec: string) =>
	entries.exact.has(spec) || entries.patterns.some((p) => p.test(spec));

/** Thrown when the generated files the check reads are not there (the package was not built). */
export class CatalogError extends Error {}

/**
 * Reads `components.json` and `parts.json` from `dist` and the `exports` of the `package.json` above it: in a
 * published package `dist/` sits next to `package.json`, and so it does in this repository.
 */
export function loadCatalog(dist: string): Catalog {
	const read = (file: string) => {
		const path = join(dist, file);
		if (!existsSync(path))
			throw new CatalogError(
				`${path} is missing: build the package (bun run build) or reinstall it`
			);
		return JSON.parse(readFileSync(path, "utf8"));
	};
	const pkg = read("../package.json") as { exports: Record<string, unknown> };
	return buildCatalog({
		manifest: read("components.json"),
		parts: read("parts.json"),
		packageExports: Object.keys(pkg.exports),
		utilitiesCss: existsSync(join(dist, "styles/utilities.css"))
			? readFileSync(join(dist, "styles/utilities.css"), "utf8")
			: undefined,
	});
}
