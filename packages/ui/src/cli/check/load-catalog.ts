import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { buildCatalog, type Catalog } from "./catalog.ts";
import { optInSheets } from "./sheets.ts";
import { readSheets } from "./styling.ts";

/** Thrown when the generated files the check reads are not there (the package was not built). */
export class CatalogError extends Error {}

/**
 * Reads `components.json`, `parts.json` and `tokens.json` from `dist`, its style sheets, and the `exports` of the
 * `package.json` above it: in a published package `dist/` sits next to `package.json`, and so it does in this
 * repository.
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
		tokens: existsSync(join(dist, "tokens.json")) ? read("tokens.json") : undefined,
		stylesCss: readSheets(join(dist, "styles")),
	});
}

/** The classes of the opt-in style sheets (`Catalog.sheetOf`) alone, for `doctor`; empty when `dist` is not built. */
export function loadSheetOf(dist: string): Map<string, string> {
	const path = join(dist, "parts.json");
	return existsSync(path)
		? optInSheets(JSON.parse(readFileSync(path, "utf8")).stylesheets)
		: new Map();
}
