// The vite config patch of init: add the kit's plugins to `plugins: [...]` with their imports, each only when absent.
import { addImport } from "./init-shared.ts";

export const VITE_IMPORT = /import\s*\{([^}]*)\}\s*from\s*["']@codeatlasdev\/ui\/vite["'];?/;

/** Add `names` to an existing `@codeatlasdev/ui/vite` import, or insert one. Sorted, so the output is stable. */
export function mergeViteImport(src: string, names: string[]): string {
	const m = src.match(VITE_IMPORT);
	if (!m)
		return addImport(
			src,
			`import { ${[...names].sort().join(", ")} } from "@codeatlasdev/ui/vite";`
		);
	const have = m[1]
		.split(",")
		.map((n) => n.trim())
		.filter(Boolean);
	const all = [...new Set([...have, ...names])].sort();
	return src.replace(m[0], `import { ${all.join(", ")} } from "@codeatlasdev/ui/vite";`);
}

/** A plugin init adds to `plugins` when absent: its export name and the call it writes. */
export interface VitePlugin {
	name: string;
	call: string;
}

/** Appends the missing `plugins` to the `plugins: [...]` array of a vite config, with their imports. `null`: no array to patch. */
export function viteConfigPatch(
	src: string,
	themeSpec: string,
	plugins: readonly VitePlugin[]
): string | null {
	const missing = plugins.filter((p) => !src.includes(`${p.name}(`));
	if (!missing.length) return src;
	// `plugins: [ sveltekit(...) ]`: append after the last element of the array.
	const m = src.match(/plugins:\s*\[/);
	if (!m || m.index === undefined) return null;
	// Find the matching `]` by bracket depth, skipping strings.
	let depth = 0;
	let end = -1;
	for (let i = m.index + m[0].length - 1; i < src.length; i++) {
		const ch = src[i];
		if (ch === '"' || ch === "'" || ch === "`") {
			const q = ch;
			for (i++; i < src.length && src[i] !== q; i++) if (src[i] === "\\") i++;
		} else if (ch === "[" || ch === "(" || ch === "{") depth++;
		else if (ch === "]" || ch === ")" || ch === "}") {
			depth--;
			if (depth === 0) {
				end = i;
				break;
			}
		}
	}
	if (end < 0) return null;
	const before = src.slice(0, end).replace(/\s*$/, "");
	const comma = before.endsWith(",") || before.endsWith("[") ? "" : ",";
	const added = missing.map((p) => `\n\t\t${p.call}`).join(",");
	const next = `${before}${comma}${added}\n\t${src.slice(end)}`;
	// An app that already has caThemePlugin has its own `theme` import; only add ours with the plugin.
	const withImports = mergeViteImport(
		next,
		plugins.filter((p) => next.includes(`${p.name}(`)).map((p) => p.name)
	);
	return missing.some((p) => p.name === "caThemePlugin")
		? addImport(withImports, `import { theme } from "${themeSpec}";`)
		: withImports;
}
