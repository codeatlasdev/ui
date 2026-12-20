import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { bundleLib, LIB } from "../_helpers/lib-bundle";

const BUDGET = 4096;

/** Minified, tree-shaken bundle of a source entry: gzip size and the files that went in. */
async function bundle(entry: string) {
	const res = await bundleLib(entry, { minify: true, treeShaking: true, metafile: true });
	return {
		gzip: gzipSync(res.outputFiles[0].contents).length,
		inputs: Object.keys(res.metafile.inputs),
	};
}

describe("sound bundle size", () => {
	it("the whole entry (engine, profiles, action, toggle) fits in 4 KB gzip", async () => {
		const { gzip } = await bundle("sound/index.ts");
		expect(gzip).toBeLessThanOrEqual(BUDGET);
	});

	it("no core module imports the sound entry", () => {
		// The root and every component may reach `utils/sound-bus` only; the engine stays in ./sound.
		const offenders = [...new Bun.Glob("**/*.{ts,svelte}").scanSync(LIB)].filter(
			(f) =>
				!f.startsWith("sound/") &&
				!f.includes(".test.") &&
				/from\s+['"][^'"]*\/sound\/(engine|index|action|profiles)[^'"]*['"]/.test(
					readFileSync(join(LIB, f), "utf8")
				)
		);
		expect(offenders).toEqual([]);
	});

	it("no audio file ships with the sound entry", async () => {
		const { inputs } = await bundle("sound/index.ts");
		expect(inputs.filter((f) => /\.(wav|mp3|ogg|m4a|flac)$/.test(f))).toEqual([]);
	});
});
