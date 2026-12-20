import { readFileSync } from "node:fs";
import type { MigrationFile } from "./migrations.ts";
import { isHiddenOrVendor, relPosix, walkFiles } from "./paths.ts";

/** A known breaking change the codemod cannot rewrite, located in the project (or the whole-project note). */
export interface Leftover {
	id: string;
	file?: string;
	line?: number;
	/** `Component: reason (recipe)` for a usage a codemod left, else the replacement from the registry. */
	note: string;
	component?: string;
}

/**
 * The files `migrate` reads: what the codemods rewrite and where a registry `detect` can find an old usage, the
 * app's own `app.html` included (a pre-paint script or style there, #1794).
 */
const SCANNED = /\.(svelte|ts|js|mts|mjs|astro|css|mdx|html)$/;

/** Every file under `path` that `migrate` reads (the `codeatlas-ui migrate` file list). */
export const migrateSources = (path: string) =>
	walkFiles(path, { skip: isHiddenOrVendor, test: (name) => SCANNED.test(name) });

/** File:line of every greppable old usage the registry names, for the entries a codemod cannot finish. */
export function scanLeftovers(
	files: string[],
	registry: MigrationFile[],
	cwd: string,
	rewritten: Set<string>
): Leftover[] {
	const out: Leftover[] = [];
	for (const e of registry.flatMap((m) => m.entries)) {
		if (!e.detect || (e.codemod === "yes" && rewritten.has(e.codemodId ?? ""))) continue;
		const re = new RegExp(e.detect);
		for (const file of files.filter((f) => SCANNED.test(f))) {
			const lines = readFileSync(file, "utf8").split("\n");
			lines.forEach((text, i) => {
				if (re.test(text) && !/ca-ui-migrated\(/.test(text))
					out.push({ id: e.id, file: relPosix(cwd, file), line: i + 1, note: e.replacement });
			});
		}
	}
	return out;
}
