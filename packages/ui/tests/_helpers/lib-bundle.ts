import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { type BuildOptions, build, type Metafile, type OutputFile } from "esbuild";
import { compile } from "svelte/compiler";

export const LIB = join(import.meta.dir, "../../src/lib");

/**
 * Bundles a `src/lib` entry the way a consumer would (ESM, browser, Svelte compiled in place, Svelte runtime and
 * icons left external, component CSS dropped: only JS bytes count). `options` overrides esbuild's (splitting, minify...).
 */
export async function bundleLib(entry: string, options: BuildOptions = {}) {
	const res = await build({
		entryPoints: [join(LIB, entry)],
		bundle: true,
		write: false,
		format: "esm",
		platform: "browser",
		loader: { ".css": "empty" },
		plugins: [
			{
				name: "svelte",
				setup(b) {
					b.onLoad({ filter: /\.svelte$/ }, ({ path }) => ({
						contents: compile(readFileSync(path, "utf8"), {
							filename: path,
							generate: "client",
							css: "external",
						}).js.code,
						loader: "js",
						resolveDir: dirname(path),
					}));
					b.onLoad({ filter: /\.svelte\.(js|ts)$/ }, ({ path }) => ({
						contents: readFileSync(path, "utf8"),
						loader: "ts",
						resolveDir: dirname(path),
					}));
				},
			},
		],
		...options,
		external: [
			"svelte",
			"svelte/*",
			"@lucide/svelte",
			"@lucide/svelte/*",
			...(options.external ?? []),
		],
	});
	// Nothing is written, so the files are always there; the metafile is there when `options.metafile` asks for it.
	return { outputFiles: res.outputFiles as OutputFile[], metafile: res.metafile as Metafile };
}
