import { afterAll, describe, expect, it } from "bun:test";
import { type Finding, runDoctor } from "../../src/cli/doctor.ts";
import { init } from "../../src/cli/init.ts";
import { project } from "../_helpers/project";
import { cleanTmp } from "../_helpers/tmp";

// #1886: doctor on a plain Vite + Svelte app checks the wiring init writes for it, and the Kit-only plugin it must not have.
afterAll(cleanTmp);

const SPA = {
	"package.json": JSON.stringify({
		dependencies: { "@codeatlasdev/ui": "^5.0.0", svelte: "^5.0.0" },
		devDependencies: { vite: "^8.0.0", "@sveltejs/vite-plugin-svelte": "^6.0.0" },
	}),
	"vite.config.ts": `import { svelte } from "@sveltejs/vite-plugin-svelte";\nimport { defineConfig } from "vite";\n\nexport default defineConfig({\n\tplugins: [svelte()],\n});\n`,
	"index.html": `<!doctype html>\n<html lang="en">\n<head><meta name="viewport" content="width=device-width, initial-scale=1" /></head>\n<body><div id="app"></div><script type="module" src="/src/main.ts"></script></body>\n</html>\n`,
	"src/main.ts": `import { mount } from "svelte";\nimport App from "./App.svelte";\n\nmount(App, { target: document.getElementById("app")! });\n`,
	"src/App.svelte": `<script lang="ts">\n\timport { toast } from "@codeatlasdev/ui";\n</script>\n\n<button onclick={() => toast.success("Saved")}>Save</button>\n`,
};
const ids = (root: string) =>
	(runDoctor(root, { log: () => {} }).findings as Finding[]).map((f) => f.id);

describe("doctor on a plain Vite + Svelte app (#1886)", () => {
	it("reports the missing theme plugin, CSS, colorScheme.init, Toaster and viewport", () => {
		const found = ids(project(SPA));
		expect(found).not.toContain("no-framework");
		for (const id of [
			"wiring-vite",
			"wiring-css",
			"spa-color-scheme",
			"spa-toaster",
			"viewport-fit",
		])
			expect(found, id).toContain(id);
	});

	it("is clean after init --write", () => {
		const root = project(SPA);
		init(root, { write: true, log: () => {} });
		expect(
			ids(root).filter(
				(id) => id.startsWith("spa-") || id.startsWith("wiring-") || id === "viewport-fit"
			)
		).toEqual([]);
	});

	it("flags caErrorPlugin({ scaffold }), which writes Kit routes into a Vite app", () => {
		const root = project({
			...SPA,
			"vite.config.ts": `import { caErrorPlugin, caThemePlugin } from "@codeatlasdev/ui/vite";\nimport { theme } from "./src/lib/theme.ts";\n\nexport default { plugins: [caThemePlugin(theme), caErrorPlugin({ scaffold: true, theme })] };\n`,
		});
		expect(ids(root)).toContain("spa-error-scaffold");
	});
});
