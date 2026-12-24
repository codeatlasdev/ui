import { stablePartNames } from "../../lib/testing/parts.ts";
import { optInSheets, type Stylesheet } from "./sheets.ts";
import { libraryTokens } from "./styling.ts";
import type { TokenKind } from "./token-kinds.ts";
import { typeAliases } from "./values.ts";

/** The package name every check looks for in an import. */
export const PACKAGE = "@codeatlasdev/ui";

/** The slice of a `components.json` component the check reads. The file is the contract: the build scripts that write
 * it are not imported here, so the package's own type check never reaches them. */
export interface CatalogComponent {
	name: string;
	import: string;
	props: { name: string; optional?: boolean; type?: string; default?: string }[];
	snippets: { name: string; optional?: boolean }[];
	rest?: string[]; // the tags the remaining attributes go to (#1066); absent: none
	extends?: string; // the type the props extend, as written
	deprecated?: string; // the replacement to use
}

/** What the static check knows about the library: the manifest, the entry points and the stable parts. */
export interface Catalog {
	/** Components by `<entry point>#<name>`. */
	components: Map<string, CatalogComponent>;
	/** Every name an entry point exports (components, functions, stores, types), by import specifier. */
	exportsAt: Map<string, Set<string>>;
	types: Map<string, string>;
	/** The entry points that export a name. */
	homes: Map<string, string[]>;
	/** Entry points of `package.json` `exports` as import specifiers, with `*` patterns as regular expressions. */
	entries: { exact: Set<string>; patterns: RegExp[] };
	/** A class of a style sheet `global.css` does not bundle, to the import that ships it (`sheet-import`). */
	sheetOf: ReadonlyMap<string, string>;
	/** `.ca-*` names an app may select: the stable parts and the utility classes. */
	stableParts: Set<string>;
	/** A stable part to the component that owns it. */
	partOwner: Map<string, string>;
	/** Every `--ca-*` the library defines: its tokens and the components' variables. Absent: not known, not checked. */
	tokens?: Set<string>;
	/** The kind of each token that has one (`token-kind`). */
	kinds: ReadonlyMap<string, TokenKind>;
}

export interface CatalogInput {
	manifest: {
		components: CatalogComponent[];
		exports: { name: string; import: string; signature?: string }[];
		/** Import specifier to every name that entry point exports (`entryNames` of `components.json`). */
		entryNames?: Record<string, string[]>;
	};
	/** `parts.json`. */
	parts: {
		components: {
			name: string;
			parts: { name: string; stable: boolean }[];
			/** The component's `--ca-*` variables. */
			variables?: string[];
		}[];
		/** The shipped style sheets and what an app imports to get each one. */
		stylesheets?: Stylesheet[];
	};
	/** `tokens.json`: the theme tokens. */
	tokens?: { tokens: { name: string; kind?: TokenKind }[] };
	/** The text of the package's style sheets: the knobs they declare or read with a default are public too. */
	stylesCss?: string;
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
	tokens,
	stylesCss = "",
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
	const variables = parts.components.flatMap((c) => c.variables ?? []);
	const known =
		tokens &&
		libraryTokens(
			tokens.tokens.map((t) => t.name),
			variables,
			stylesCss
		);
	const kinds = new Map(tokens?.tokens.flatMap((t) => (t.kind ? [[t.name, t.kind] as const] : [])));
	return {
		components,
		exportsAt,
		types: typeAliases(manifest.exports),
		homes,
		entries,
		sheetOf: optInSheets(parts.stylesheets),
		stableParts,
		partOwner,
		tokens: known,
		kinds,
	};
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
