/** The parts of the shipped style sheets: the classes a sheet adds that no component owns (#1800, #1808). */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { extractClasses, INTERNAL_CLASS } from "./classes.ts";
import { LIB, PKG, ROOT } from "./paths.ts";
import type { ManifestPart } from "./styling.ts";

export interface ManifestStylesheet {
	/** `styles/prose.css`. */
	name: string;
	/** What an app imports to get it: `global.css` when it bundles the sheet (through `core.css`), else its own export. */
	import: string;
	parts: ManifestPart[];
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
	const out: ManifestStylesheet[] = [];
	for (const file of readdirSync(STYLES)
		.filter((f) => f.endsWith(".css"))
		.sort()) {
		const sheet = `styles/${file}`;
		const parts = extractClasses(readFileSync(join(STYLES, file), "utf8"))
			.filter((name) => !seen.has(name))
			.map((name) => ({ name, stable: !INTERNAL_CLASS.test(name) }));
		if (!parts.length) continue;
		for (const p of parts) seen.add(p.name);
		const bundled = core.includes(`'./${file}'`);
		if (!bundled && !exported.has(`./${sheet}`))
			throw new Error(`${sheet} defines classes but no export or core.css import ships it`);
		out.push({ name: sheet, import: `${PKG}/${bundled ? "styles/global.css" : sheet}`, parts });
	}
	return out;
}
