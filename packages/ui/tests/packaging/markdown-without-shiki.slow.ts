import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { built, installBuilt, PKG, viteBuild } from "../_helpers/consumer";

// #2428: `/markdown` and `/chat` build without `shiki`; code blocks then render as plain text. Needs `bun run build`.

let root = "";

const file = (path: string, content: string) => {
	mkdirSync(join(root, path, ".."), { recursive: true });
	writeFileSync(join(root, path), content);
};

beforeAll(() => {
	if (!built) return;
	root = mkdtempSync(join(tmpdir(), "ca-no-shiki-"));
	installBuilt(root, ["shiki"]);
	file(
		"package.json",
		JSON.stringify({
			name: "no-shiki",
			type: "module",
			dependencies: { svelte: "^5" },
			devDependencies: { vite: "*", "@sveltejs/vite-plugin-svelte": "*" },
		})
	);
	file(
		"vite.config.ts",
		`import { svelte } from "@sveltejs/vite-plugin-svelte";\nimport { defineConfig } from "vite";\n\nexport default defineConfig({ plugins: [svelte()] });\n`
	);
	file(
		"index.html",
		`<!doctype html>\n<html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>x</title></head><body><div id="app"></div><script type="module" src="/src/main.ts"></script></body></html>\n`
	);
	file(
		"src/main.ts",
		`import { mount } from "svelte";\nimport App from "./App.svelte";\nmount(App, { target: document.body });\n`
	);
	const init = Bun.spawnSync(["bun", join(PKG, "dist/bin/codeatlas-ui.js"), "init", "--write"], {
		cwd: root,
	});
	if (init.exitCode !== 0) throw new Error(`init failed: ${init.stdout}${init.stderr}`);
}, 120_000);

afterAll(() => {
	if (root) rmSync(root, { recursive: true, force: true });
});

describe.skipIf(!built)("an app without shiki (#2428)", () => {
	it.each([
		["markdown", "Markdown", "<Markdown source={'```js\\n1\\n```'} />"],
		["chat", "AgentChat", "<p>{typeof AgentChat}</p>"],
	])(
		"builds with /%s",
		async (entry, name, markup) => {
			file(
				"src/App.svelte",
				`<script lang="ts">\n\timport { ${name} } from "@codeatlasdev/ui/${entry}";\n</script>\n\n${markup}\n`
			);
			const r = await viteBuild(root);
			expect(r.code, r.text).toBe(0);
		},
		120_000
	);
});
