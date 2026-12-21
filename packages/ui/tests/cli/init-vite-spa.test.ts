import { afterAll, describe, expect, it } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { detectFramework, init } from "../../src/cli/init.ts";
import { project as makeProject } from "../_helpers/project";
import { cleanTmp } from "../_helpers/tmp";

// #1886: a plain Vite + Svelte 5 app (no Kit, no Astro) was refused by init, and so was `init --agents`.
afterAll(cleanTmp);

const project = (files: Record<string, string>) => makeProject(files, "ca-spa-");
const read = (root: string, path: string) => readFileSync(join(root, path), "utf8");

const SPA = {
	"package.json": JSON.stringify({
		devDependencies: { svelte: "^5.0.0", vite: "^8.0.0", "@sveltejs/vite-plugin-svelte": "^6.0.0" },
	}),
	"vite.config.ts": `import { svelte } from "@sveltejs/vite-plugin-svelte";\nimport { defineConfig } from "vite";\n\nexport default defineConfig({\n\tplugins: [svelte()],\n});\n`,
	"index.html": `<!doctype html>\n<html lang="en">\n<head><meta name="viewport" content="width=device-width, initial-scale=1" /></head>\n<body><div id="app"></div><script type="module" src="/src/main.ts"></script></body>\n</html>\n`,
	"src/main.ts": `import { mount } from "svelte";\nimport App from "./App.svelte";\n\nconst app = mount(App, { target: document.getElementById("app")! });\n\nexport default app;\n`,
	"src/App.svelte": `<script lang="ts">\n\tlet count = $state(0);\n</script>\n\n<button onclick={() => count++}>{count}</button>\n`,
};

describe("init on a plain Vite + Svelte app (#1886)", () => {
	it("is detected as its own target", () => {
		expect(detectFramework(project(SPA))).toBe("vite-spa");
		const kitToo = project({
			...SPA,
			"package.json": JSON.stringify({
				devDependencies: { svelte: "^5", vite: "^8", "@sveltejs/kit": "^2" },
			}),
		});
		expect(detectFramework(kitToo)).toBe("sveltekit");
	});

	it("wires the CSS, the theme plugin, colorScheme and the Toaster, and no Kit-only file", () => {
		const root = project(SPA);
		const lines: string[] = [];
		expect(init(root, { write: true, log: (l) => lines.push(l) })).toBe(true);
		expect(lines.join("\n")).toContain("Vite + Svelte");
		const config = read(root, "vite.config.ts");
		expect(config).toContain("caThemePlugin(theme)");
		expect(config).not.toContain("caErrorPlugin");
		expect(config).toContain('import { theme } from "./src/lib/theme.ts";');
		expect(read(root, "src/lib/theme.ts")).toContain('from "@codeatlasdev/ui/vite"');
		const main = read(root, "src/main.ts");
		expect(main).toContain('import "@codeatlasdev/ui/styles/global.css";');
		expect(main.indexOf("colorScheme.init();")).toBeGreaterThan(-1);
		expect(main.indexOf("colorScheme.init();")).toBeLessThan(main.indexOf("mount(App"));
		const app = read(root, "src/App.svelte");
		expect(app).toContain('import { Toaster } from "@codeatlasdev/ui";');
		expect(app).toContain("<Toaster />");
		expect(read(root, "index.html")).toContain("viewport-fit=cover");
		expect(existsSync(join(root, "src/routes"))).toBe(false);
		expect(existsSync(join(root, "src/hooks.server.ts"))).toBe(false);
	});

	it("is idempotent, and a dry run writes nothing", () => {
		const dry = project(SPA);
		init(dry, { log: () => {} });
		expect(read(dry, "src/main.ts")).toBe(SPA["src/main.ts"]);
		expect(existsSync(join(dry, "src/lib/theme.ts"))).toBe(false);

		const root = project(SPA);
		init(root, { write: true, log: () => {} });
		const before = ["vite.config.ts", "src/main.ts", "src/App.svelte", "index.html"].map((f) =>
			read(root, f)
		);
		const lines: string[] = [];
		init(root, { write: true, log: (l) => lines.push(l) });
		expect(
			["vite.config.ts", "src/main.ts", "src/App.svelte", "index.html"].map((f) => read(root, f))
		).toEqual(before);
		expect(lines.join("\n")).not.toMatch(/\b(create|patch)\b/);
	});

	it("--agents works in a project init does not set up", () => {
		const root = project({ "package.json": JSON.stringify({ dependencies: { react: "^19" } }) });
		const lines: string[] = [];
		expect(init(root, { write: true, agents: ["cursor"], log: (l) => lines.push(l) })).toBe(true);
		expect(existsSync(join(root, ".cursor/mcp.json"))).toBe(true);
		expect(lines.join("\n")).toContain("only the agents");
		expect(init(project({ "package.json": "{}" }), { log: () => {} })).toBe(false);
	}, 15000);
});
