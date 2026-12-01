import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { build } from "esbuild";
import { compile } from "svelte/compiler";

const LIB = join(import.meta.dir, "../src/lib");

/** Bundles `motion/index.ts` the way an app does, with code splitting: one output per chunk. */
async function chunks() {
	const res = await build({
		entryPoints: [join(LIB, "motion/index.ts")],
		bundle: true,
		write: false,
		format: "esm",
		splitting: true,
		outdir: "out",
		minify: false,
		platform: "browser",
		loader: { ".css": "empty" },
		external: ["svelte", "svelte/*", "@lucide/svelte", "@lucide/svelte/*", "esm-env"],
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
	});
	return res.outputFiles.map((f) => ({ path: f.path, text: f.text }));
}

describe("./motion bundle (#1100)", () => {
	it("keeps the confetti engine out of the entry: it is a dynamic import", async () => {
		const out = await chunks();
		const entry = out.find((f) => f.path.endsWith("/index.js"));
		const engine = out.find(
			(f) => f.text.includes("data-ca-confetti") || f.text.includes("caConfetti")
		);
		expect(entry).toBeDefined();
		expect(engine).toBeDefined();
		expect(engine?.path).not.toBe(entry?.path);
		expect(entry?.text).not.toContain("caConfetti");
		expect(entry?.text).toMatch(/import\(["']\.\/chunk-|import\(["']\.\/confetti/);
	});
});
