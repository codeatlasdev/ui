// Shared by size-limit.ts and the bundle-content tests: bundle an entry of dist/ the way a consumer's
// bundler would (esbuild, ESM, minified, tree-shaken, Svelte runtime included).
import { readFileSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { gzipSync } from "node:zlib";
import { build, type Plugin } from "esbuild";
import { compile, compileModule } from "svelte/compiler";

export const dist = join(import.meta.dir, "..", "dist");

export interface Entry {
	name: string;
	/** JS entry contents (resolved from dist) or a CSS file path under dist. */
	js?: string;
	css?: string;
	/** Skipped when this path under dist does not exist (an entry that has not landed yet). */
	requires?: string;
	/** Optional peers the entry imports lazily: not part of the byte budget (the consumer installs them). */
	external?: string[];
	/** Default `external`: the budget is our own code. `bundled` counts the Svelte runtime too. */
	svelte?: "external" | "bundled";
	/**
	 * Measure only the code under this directory of dist (`canvas/flow`): every other file of the package the entry
	 * imports is left out, as are the packages it depends on. For a budget stated as "this kit's own bytes".
	 */
	own?: string;
}

/** The entry of a package subpath that re-exports one file of dist: `subpath("./offline/worker", "offline/worker.js")`. */
export const subpath = (name: string, file: string): Entry => ({
	name,
	js: `export * from "./${file}";`,
	requires: file,
});

/** Entries share most of dist: each file is compiled once per process. */
const compiled = new Map<string, string>();
const once = (path: string, make: (source: string) => string) => {
	const hit = compiled.get(path) ?? make(readFileSync(path, "utf8"));
	compiled.set(path, hit);
	return { contents: hit, loader: "js" as const, resolveDir: dirname(path) };
};

/** Compiles .svelte and .svelte.js/.ts files from dist the way vite-plugin-svelte would. */
export const sveltePlugin: Plugin = {
	name: "svelte",
	setup(b) {
		b.onLoad({ filter: /\.svelte$/ }, ({ path: filename }) =>
			once(filename, (s) => compile(s, { filename, generate: "client", css: "external" }).js.code)
		);
		b.onLoad({ filter: /\.svelte\.(js|ts)$/ }, ({ path: filename }) =>
			once(filename, (s) => compileModule(s, { filename, generate: "client" }).js.code)
		);
	},
};

/** Leaves out every file of dist outside `dir`, and every bare import (Svelte, icons, peers): what is left is `dir`'s own code. */
function ownOnly(dir: string): Plugin {
	const own = join(dist, dir) + sep;
	return {
		name: "own-only",
		setup(b) {
			b.onResolve({ filter: /^[^./]|^\.\.?\// }, (args) => {
				if (args.kind === "entry-point") return undefined;
				const bare = !args.path.startsWith(".");
				if (bare) return { path: args.path, external: true };
				const file = resolve(args.resolveDir, args.path);
				return file.startsWith(own) ? undefined : { path: args.path, external: true };
			});
		},
	};
}

/** Gzip size, plus the package modules in the bundle (the tree-shaking guard) and the ones that weigh most. */
export async function measure(e: Entry): Promise<{
	gzip: number;
	modules: string[];
	code: string;
	top: { module: string; bytes: number }[];
}> {
	const res = await build({
		// The metafile's input paths are relative to this: `dist/...` from any caller's working directory.
		absWorkingDir: join(dist, ".."),
		metafile: true,
		stdin: e.css
			? { contents: `@import "./${e.css}";`, resolveDir: dist, loader: "css" }
			: { contents: e.js ?? "", resolveDir: dist, loader: "js" },
		bundle: true,
		minify: true,
		format: "esm",
		write: false,
		outdir: "out",
		treeShaking: true,
		conditions: ["svelte", "browser", "import", "default"],
		mainFields: ["svelte", "browser", "module", "main"],
		plugins: [sveltePlugin, ...(e.own ? [ownOnly(e.own)] : [])],
		logLevel: "error",
		// Remote/relative assets (fonts) are not part of the byte budget.
		external: e.css
			? ["*.woff2"]
			: [...(e.external ?? []), ...(e.svelte === "bundled" ? [] : ["svelte", "svelte/*"])],
		// esm-env picks its production build from the "development" condition being absent.
	});
	// A CSS bundle yields one .css file; JS bundles yield one .js (esbuild extracts no css for stdin js).
	const out = res.outputFiles.find((f) => f.path.endsWith(e.css ? ".css" : ".js"));
	if (!out) throw new Error(`no output for ${e.name}`);
	const meta =
		res.metafile.outputs[
			Object.keys(res.metafile.outputs).find((k) => k.endsWith(e.css ? ".css" : ".js")) ?? ""
		];
	const modules = Object.keys(meta?.inputs ?? {}).filter((k) => k.startsWith("dist/"));
	const top = Object.entries(meta?.inputs ?? {})
		.map(([module, { bytesInOutput }]) => ({ module, bytes: bytesInOutput }))
		.sort((a, b) => b.bytes - a.bytes)
		.slice(0, 6);
	return { gzip: gzipSync(out.contents, { level: 9 }).length, modules, code: out.text, top };
}

/**
 * Strings of groups that a Button-only bundle must not contain (#325): each component pays only for
 * its own i18n group. One sample per group, English and pt-BR where the text differs.
 */
export const FOREIGN_STRINGS = [
	// commandPalette
	"Command palette",
	"Paleta de comandos",
	"Search failed",
	// combobox
	"Selected values",
	"Valores selecionados",
	// appShell
	"Module navigation",
	"Navegação de módulos",
	"Resize navigation panel",
	// motionStage
	"Replay",
	// docs / copyButton
	"On this page",
	"Could not copy",
];

/** esbuild escapes non-ASCII (`…`, `ã`) in minified output; compare decoded text. */
const decode = (code: string) =>
	code.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(Number.parseInt(h, 16)));

/** The sampled strings of other components' groups found in a bundle. */
export function foreignStrings(code: string): string[] {
	const text = decode(code);
	return FOREIGN_STRINGS.filter((s) => text.includes(s));
}
