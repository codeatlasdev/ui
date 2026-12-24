import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { runDoctor } from "../../src/cli/doctor.ts";
import { built, spaApp, viteBuild } from "../_helpers/consumer";

// #1886: a plain Vite + Svelte 5 app, set up by the BUILT `codeatlas-ui init --write`, builds with the theme script in
// index.html and the kit's CSS in the bundle, and doctor finds nothing to wire. Needs `bun run build`.

let root = "";

beforeAll(() => {
	if (built)
		root = spaApp(
			`<script lang="ts">\n\timport { Button } from "@codeatlasdev/ui";\n</script>\n\n<Button>Save</Button>\n`
		);
}, 120_000);

afterAll(() => {
	if (root) rmSync(root, { recursive: true, force: true });
});

describe.skipIf(!built)("a plain Vite + Svelte app set up by init (#1886)", () => {
	it("builds with the theme script in index.html and the kit's CSS in the bundle", async () => {
		const r = await viteBuild(root);
		expect(r.code, r.text).toBe(0);
		const html = readFileSync(join(root, "dist/index.html"), "utf8");
		expect(html).toContain('id="ca-theme-init"');
		expect(html).toContain("viewport-fit=cover");
		const css = readdirSync(join(root, "dist/assets")).filter((f) => f.endsWith(".css"));
		expect(
			css.some((f) => readFileSync(join(root, "dist/assets", f), "utf8").includes("--ca-"))
		).toBe(true);
	}, 120_000);

	it("leaves doctor nothing to wire", () => {
		const ids = runDoctor(root, { log: () => {} }).findings.map((f) => f.id);
		expect(ids.filter((id) => /^(wiring-|spa-|viewport-fit|no-framework)/.test(id))).toEqual([]);
	});
});
