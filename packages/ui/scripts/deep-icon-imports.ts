/**
 * Build step after `svelte-package` (#1881): `import { X } from "@lucide/svelte"` in `dist` becomes
 * `import X from "@lucide/svelte/icons/x"`. The barrel also exports every icon as a namespace (`icons`), so a single
 * barrel import makes a consumer's dependency pre-bundle (Vite `optimizeDeps`, which `vite-plugin-svelte` runs for
 * Svelte libraries) compile all ~2000 icons before the first page: 2125 of 2755 modules, 3.4 of 6.2 MB. The source keeps
 * the barrel (one line, any icon by name); `@lucide/svelte` is pinned exactly, so the paths are the ones it ships.
 *
 *   bun scripts/deep-icon-imports.ts dist
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

/** A static import from the barrel (no `type`: svelte-package already erased type imports). */
export const BARREL = /import\s*\{([^}]*)\}\s*from\s*["']@lucide\/svelte["'];?/;

/**
 * Every name the barrel exports (icons and their deprecated aliases) mapped to the file under `@lucide/svelte/icons/`,
 * read from the barrel's own re-export lists.
 */
export function iconFiles(
	root = dirname(Bun.resolveSync("@lucide/svelte/package.json", import.meta.dir))
): Map<string, string> {
	const files = new Map<string, string>();
	const lists = [
		"icons/index.js",
		"aliases/aliases.js",
		"aliases/prefixed.js",
		"aliases/suffixed.js",
	];
	for (const list of lists) {
		const source = readFileSync(join(root, "dist", list), "utf8");
		for (const m of source.matchAll(
			/default as (\w+)\s*\}\s*from\s*'\.\.?\/(?:icons\/)?([\w-]+)\.(?:svelte|js)'/g
		))
			files.set(m[1], m[2]);
	}
	return files;
}

/** `code` with each barrel import split into one deep import per icon, kept on its line (line numbers unchanged). */
export function rewriteIconImports(code: string, files: Map<string, string>): string {
	return code.replace(new RegExp(BARREL, "g"), (_, specifiers: string) =>
		specifiers
			.split(",")
			.map((s) => s.trim())
			.filter(Boolean)
			.map((s) => {
				const [name, local = name] = s.split(/\s+as\s+/);
				const file = files.get(name);
				if (!file)
					throw new Error(
						`deep-icon-imports: "${name}" is not an icon of @lucide/svelte; import it from its own path`
					);
				return `import ${local} from "@lucide/svelte/icons/${file}";`;
			})
			.join(" ")
	);
}

if (import.meta.main) {
	const dist = process.argv[2] ?? "dist";
	const files = iconFiles();
	let rewritten = 0;
	for (const f of readdirSync(dist, { recursive: true, encoding: "utf8" })) {
		if (!/\.(js|svelte)$/.test(f)) continue;
		const path = join(dist, f);
		const code = readFileSync(path, "utf8");
		if (!BARREL.test(code)) continue;
		writeFileSync(path, rewriteIconImports(code, files));
		rewritten++;
	}
	console.log(`deep-icon-imports: ${rewritten} files import icons by path`);
}
