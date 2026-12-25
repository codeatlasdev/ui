// The `doctor` check of an Astro app: a page whose components come with no global stylesheet has no style at all.
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Finding } from "./doctor.ts";
import { relPosix } from "./paths.ts";

const GLOBAL = "@codeatlasdev/ui/styles/global.css";
/** A component of the library, not a type, a function or a style sheet: its name is capitalized. */
const FROM = /\bfrom\s{0,20}["']@codeatlasdev\/ui(?:\/|["'])/g;
/** Whether `src` imports one: what stands between that `from` and the `import` before it. */
export function importsComponent(src: string): boolean {
	let read = 0;
	for (const { 0: from, index } of src.matchAll(FROM)) {
		const [, ...statements] = src.slice(read, index).split(/\bimport(?=\s)/);
		const names = statements.at(-1) ?? "";
		if (/\b[A-Z]/.test(names) && !/^\s+type\b|[;'"]/.test(names)) return true;
		read = index + from.length;
	}
	return false;
}
/** `import x from "y"`, `import "y"`, `@import "y"`. */
const IMPORT = /(?:\bfrom|\bimport)\s*(?:\(\s*)?(?:url\()?["']([^"']+)["']/g;
/** What `src` imports, as written. */
export const importsIn = (src: string): string[] => [...src.matchAll(IMPORT)].map((m) => m[1]);
const ALIASES: [string, string][] = [
	["@/", "src/"],
	["~/", "src/"],
	["$lib/", "src/lib/"],
	["/", ""],
];
const ENDINGS = ["", ".ts", ".js", ".svelte", ".astro", "/index.ts", "/index.js"];

function resolve(root: string, from: string, spec: string): string | undefined {
	const alias = ALIASES.find(([prefix]) => spec.startsWith(prefix));
	if (!alias && !spec.startsWith(".")) return undefined;
	const base = alias
		? join(root, alias[1], spec.slice(alias[0].length))
		: join(dirname(from), spec);
	return ENDINGS.map((end) => base + end).find((f) => existsSync(f) && statSync(f).isFile());
}

/** Pages under `src/pages` that reach a library component and no import of `global.css`. */
export function astroStyleFindings(root: string, files: string[]): Finding[] {
	// The config may add the sheet to every page.
	if (files.some((f) => /astro\.config\./.test(f) && readFileSync(f, "utf8").includes(GLOBAL)))
		return [];
	const out: Finding[] = [];
	for (const page of files) {
		const file = relPosix(root, page);
		if (!/^src\/pages\/(?:(?!_)[^/]+\/)*(?!_)[^/]+\.astro$/.test(file)) continue;
		const seen = new Set([page]);
		let components = false;
		let styled = false;
		// A layout or sheet that cannot be followed may hold the import: say nothing.
		let unknown = false;
		for (const path of seen) {
			const src = readFileSync(path, "utf8");
			components ||= importsComponent(src);
			for (const spec of importsIn(src)) {
				if (spec === GLOBAL) styled = true;
				else if (!spec.startsWith("@codeatlasdev/ui")) {
					const next = resolve(root, path, spec);
					if (next) seen.add(next);
					else unknown ||= /\.(astro|css)$/.test(spec);
				}
			}
		}
		if (components && !styled && !unknown)
			out.push({
				id: "astro-global-css",
				// An error in 6.0: a `doctor` that passed must not fail on a minor.
				level: "warn",
				message: `this page renders library components without ${GLOBAL}, so it has no style`,
				fix: `add import "${GLOBAL}" to the frontmatter of the layout this page uses, or of the page`,
				file,
			});
	}
	return out;
}
