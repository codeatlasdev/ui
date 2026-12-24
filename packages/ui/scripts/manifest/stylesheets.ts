/** The parts of the shipped style sheets: the classes a sheet adds that no component owns (#1800, #1808). */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { extractClasses, INTERNAL_CLASS } from "./classes.ts";
import { LIB, PKG, ROOT } from "./paths.ts";
import { extractDataAttributes, type ManifestDataAttribute, type ManifestPart } from "./styling.ts";
import { buildTokens } from "./tokens.ts";
import { describeVariables } from "./variable-docs.ts";

export interface ManifestStylesheet {
	/** `styles/prose.css`. */
	name: string;
	/** What an app imports to get it: `global.css` when it bundles the sheet (through `core.css`), else its own export. */
	import: string;
	parts: ManifestPart[];
	/**
	 * The `--ca-<stem>-*` it declares or reads, `<stem>` from its classes (`ca-mk-card` → `--ca-mk-*`): its knobs.
	 * Public theme tokens are left out: `tokens.json` documents them.
	 */
	variables: string[];
	about: Record<string, string>;
	/** The `data-*` hooks it selects on, with the values it styles. */
	data: ManifestDataAttribute[];
}

/** The knobs of a sheet: its `--ca-*` names that share a stem with one of its classes and are no theme token. */
function sheetVariables(css: string, classes: string[], tokens: ReadonlySet<string>): string[] {
	const stems = new Set(classes.map((c) => c.slice(3).split(/[-_]/)[0]));
	const names = [...css.matchAll(/(--ca-[\w-]+)\s*:|var\(\s*(--ca-[\w-]+)/g)].map(
		(m) => m[1] ?? m[2]
	);
	return [...new Set(names)]
		.filter((v) => !tokens.has(v) && stems.has(v.slice(5).split("-")[0]))
		.sort();
}

const STYLES = join(LIB, "styles");

/**
 * Every shipped sheet with a class of its own: Markdown output (`.ca-prose`, `.ca-code`), utilities
 * (`.ca-sr-only`, `.ca-truncate`), `nativeFeel`'s `.ca-selectable`. A class is listed under the first sheet
 * (by name) that defines it; one a component already owns is that component's part. `ca-x-*` is internal.
 */
export function stylesheetParts(owned: ReadonlySet<string>): ManifestStylesheet[] {
	const exported = new Set(
		Object.keys(JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).exports)
	);
	const core = readFileSync(join(STYLES, "core.css"), "utf8");
	const seen = new Set(owned);
	const tokens = new Set(
		buildTokens()
			.filter((t) => t.public)
			.map((t) => t.name)
	);
	const out: ManifestStylesheet[] = [];
	for (const file of readdirSync(STYLES)
		.filter((f) => f.endsWith(".css"))
		.sort()) {
		const sheet = `styles/${file}`;
		const css = readFileSync(join(STYLES, file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
		const parts = extractClasses(css)
			.filter((name) => !seen.has(name))
			.map((name) => ({ name, stable: !INTERNAL_CLASS.test(name) }));
		if (!parts.length) continue;
		for (const p of parts) seen.add(p.name);
		const bundled = core.includes(`'./${file}'`);
		if (!bundled && !exported.has(`./${sheet}`))
			throw new Error(`${sheet} defines classes but no export or core.css import ships it`);
		const variables = sheetVariables(
			css,
			parts.map((p) => p.name),
			tokens
		);
		out.push({
			name: sheet,
			import: `${PKG}/${bundled ? "styles/global.css" : sheet}`,
			parts,
			variables,
			about: describeVariables(css, "", variables),
			data: extractDataAttributes(css),
		});
	}
	return out;
}
