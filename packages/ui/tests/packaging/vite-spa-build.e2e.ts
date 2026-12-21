import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runDoctor } from "../../src/cli/doctor.ts";
import { built, installBuilt, PKG, viteBuild } from "../_helpers/consumer";

// #1886: a plain Vite + Svelte 5 app, set up by the BUILT `codeatlas-ui init --write`, builds with the theme script in
// index.html and the kit's CSS in the bundle, and doctor finds nothing to wire. Needs `bun run build`.

let root = "";

const APP = {
	"package.json": JSON.stringify({
		name: "spa-fixture",
		type: "module",
		dependencies: { "@codeatlasdev/ui": "*", svelte: "^5" },
		devDependencies: { vite: "*", "@sveltejs/vite-plugin-svelte": "*" },
	}),
	"vite.config.ts": `import { svelte } from "@sveltejs/vite-plugin-svelte";\nimport { defineConfig } from "vite";\n\nexport default defineConfig({\n\tplugins: [svelte()],\n});\n`,
	"index.html": `<!doctype html>\n<html lang="en">\n<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>x</title></head>\n<body><div id="app"></div><script type="module" src="/src/main.ts"></script></body>\n</html>\n`,
	"src/main.ts": `import { mount } from "svelte";\nimport App from "./App.svelte";\n\nmount(App, { target: document.getElementById("app")! });\n`,
	"src/App.svelte": `<script lang="ts">\n\timport { Button } from "@codeatlasdev/ui";\n</script>\n\n<Button>Save</Button>\n`,
};

beforeAll(() => {
	if (!built) return;
	root = mkdtempSync(join(tmpdir(), "ca-spa-build-"));
	installBuilt(root);
	for (const [path, content] of Object.entries(APP)) {
		mkdirSync(join(root, path, ".."), { recursive: true });
		writeFileSync(join(root, path), content);
	}
	const init = Bun.spawnSync(["bun", join(PKG, "dist/bin/codeatlas-ui.js"), "init", "--write"], {
		cwd: root,
	});
	if (init.exitCode !== 0) throw new Error(`init failed: ${init.stdout}${init.stderr}`);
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
