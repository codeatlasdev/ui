import { describe, expect, it } from "bun:test";
import { bundleLib } from "../_helpers/lib-bundle";

/** Bundles `motion/index.ts` the way an app does, with code splitting: one output per chunk. */
async function chunks() {
	const res = await bundleLib("motion/index.ts", {
		splitting: true,
		outdir: "out",
		minify: false,
		external: ["esm-env"],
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
