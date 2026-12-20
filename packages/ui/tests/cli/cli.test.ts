import { afterAll, describe, expect, it } from "bun:test";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { init } from "../../src/cli/init.ts";
import { migrateSources } from "../../src/cli/migrate-scan.ts";
import { migrate } from "../../src/cli/migrate.ts";
import { guardSource } from "../../src/cli/ui-guard.ts";
import { cleanTmp, tmpDir } from "../_helpers/tmp";

afterAll(cleanTmp);

function project(files: Record<string, string>): string {
	const root = tmpDir("ca-cli-");
	for (const [path, content] of Object.entries(files)) {
		mkdirSync(dirname(join(root, path)), { recursive: true });
		writeFileSync(join(root, path), content);
	}
	return root;
}
const read = (root: string, path: string) => readFileSync(join(root, path), "utf8");
const quiet = { log: () => {} };

const KIT_PKG = JSON.stringify({ devDependencies: { "@sveltejs/kit": "^2.0.0" } });
const VITE = `import { sveltekit } from '@sveltejs/kit/vite';\nimport { defineConfig } from 'vite';\n\nexport default defineConfig({\n\tplugins: [sveltekit()]\n});\n`;
const APP_HTML = `<head>\n<meta name="viewport" content="width=device-width, initial-scale=1" />\n</head>`;
const EXT_VITE = `import { sveltekit } from '@sveltejs/kit/vite';\nimport { caErrorPlugin, caThemePlugin } from "@codeatlasdev/ui/vite";\nimport { theme } from "@acme/config/theme";\n\nexport default {\n\tplugins: [sveltekit(), caThemePlugin(theme), caErrorPlugin({ scaffold: true })]\n};\n`;
const EXT_HOOKS = `import { sequence } from "@sveltejs/kit/hooks";\nimport { caThemeHandle, createErrorHandler } from "@codeatlasdev/ui/kit";\nimport { theme } from "@acme/config/theme";\n\nexport const handle = sequence(caThemeHandle(theme));\nexport const handleError = createErrorHandler();\n`;

describe("init on SvelteKit", () => {
	it("creates the theme, hook and layout in an empty project", () => {
		const root = project({ "package.json": KIT_PKG });
		expect(init(root, { ...quiet, write: true })).toBe(true);
		expect(read(root, "src/lib/theme.ts")).toContain("export const theme: ThemeOptions");
		expect(read(root, "src/hooks.server.ts")).toContain("caThemeHandle(theme)");
		expect(read(root, "src/hooks.server.ts")).toContain('from "#lib/theme.ts"');
		expect(read(root, "src/routes/+layout.svelte")).toContain("colorScheme.init()");
	});

	// The bridge is runtime behaviour: only for an app that already opens a history layer (#725, #1855).
	it("mounts <OverlayHistory /> only once the app opens a Dialog, Sheet or Drawer (#1855)", () => {
		const lines: string[] = [];
		const plain = project({ "package.json": KIT_PKG });
		init(plain, { log: (l) => lines.push(l), write: true });
		expect(read(plain, "src/routes/+layout.svelte")).not.toContain("OverlayHistory");
		expect(lines.join("\n")).toContain("mount `<OverlayHistory />`");

		const fresh = project({
			"package.json": KIT_PKG,
			"src/routes/+page.svelte": `<script>\n\timport { Button, Sheet as Panel } from "@codeatlasdev/ui";\n</script>\n`,
		});
		init(fresh, { ...quiet, write: true });
		const layout = read(fresh, "src/routes/+layout.svelte");
		expect(layout).toContain('import { OverlayHistory } from "@codeatlasdev/ui/kit"');
		expect(layout).toContain("<OverlayHistory />");

		const existing = project({
			"package.json": KIT_PKG,
			"src/routes/+layout.svelte": `<script>\n\tlet { children } = $props();\n</script>\n\n{@render children()}\n`,
			"src/lib/Confirm.svelte": `<script>\n\timport { AlertDialog } from "@codeatlasdev/ui";\n</script>\n`,
		});
		init(existing, { ...quiet, write: true });
		const patched = read(existing, "src/routes/+layout.svelte");
		expect(patched.match(/<OverlayHistory \/>/g)).toHaveLength(1);
		init(existing, { ...quiet, write: true });
		expect(read(existing, "src/routes/+layout.svelte").match(/<OverlayHistory \/>/g)).toHaveLength(
			1
		);
	});

	it("scaffolds the full setup: caErrorPlugin in vite config and createErrorHandler as handleError", () => {
		const root = project({ "package.json": KIT_PKG, "vite.config.ts": VITE });
		init(root, { ...quiet, write: true });
		const hooks = read(root, "src/hooks.server.ts");
		expect(hooks).toContain(
			'import { caThemeHandle, createErrorHandler } from "@codeatlasdev/ui/kit";'
		);
		expect(hooks).toContain("export const handle = sequence(caThemeHandle(theme));");
		expect(hooks).toContain("export const handleError = createErrorHandler();");
		const vite = read(root, "vite.config.ts");
		expect(vite).toContain("caThemePlugin(theme)");
		expect(vite).toContain("caErrorPlugin({ scaffold: true, theme })");
		expect(vite).toContain('import { caErrorPlugin, caThemePlugin } from "@codeatlasdev/ui/vite";');
		// Both plugins come after sveltekit(), theme first.
		expect(vite.indexOf("sveltekit()")).toBeLessThan(vite.indexOf("caThemePlugin(theme)"));
		expect(vite.indexOf("caThemePlugin(theme)")).toBeLessThan(vite.indexOf("caErrorPlugin("));
	});

	it("writes the same hooks on Kit 3, with the #lib import", () => {
		const root = project({
			"package.json": JSON.stringify({
				devDependencies: { "@sveltejs/kit": "^3.0.0" },
				imports: { "#lib/*": "./src/lib/*" },
			}),
		});
		init(root, { ...quiet, write: true });
		const hooks = read(root, "src/hooks.server.ts");
		expect(hooks).toContain('from "#lib/theme.ts"');
		expect(hooks).toContain("export const handleError = createErrorHandler();");
	});

	it("adds handleError to an existing hooks file that only has the theme handle", () => {
		const hooks = `import { sequence } from "@sveltejs/kit/hooks";\nimport { caThemeHandle } from "@codeatlasdev/ui/kit";\nimport { theme } from "$lib/theme";\n\nexport const handle = sequence(caThemeHandle(theme));\n`;
		const root = project({ "package.json": KIT_PKG, "src/hooks.server.ts": hooks });
		init(root, { ...quiet, write: true });
		const out = read(root, "src/hooks.server.ts");
		expect(out).toContain(
			'import { caThemeHandle, createErrorHandler } from "@codeatlasdev/ui/kit";'
		);
		expect(out).toContain("export const handleError = createErrorHandler();");
		expect(out.match(/caThemeHandle\(theme\)/g)).toHaveLength(1);
	});

	it("never replaces a handleError the app already defines, and still reports success", () => {
		const hooks = `export const handleError = ({ error }) => console.error(error);\n`;
		const root = project({ "package.json": KIT_PKG, "src/hooks.server.ts": hooks });
		const lines: string[] = [];
		init(root, { log: (l) => lines.push(l), write: true });
		const out = read(root, "src/hooks.server.ts");
		expect(out.match(/handleError/g)).toHaveLength(1);
		expect(out).toContain("caThemeHandle(theme)");
		expect(out).not.toContain("createErrorHandler");
	});

	it("does not duplicate caErrorPlugin when the vite config already has it", () => {
		const vite = VITE.replace("sveltekit()", "sveltekit(), caErrorPlugin()");
		const root = project({ "package.json": KIT_PKG, "vite.config.ts": vite });
		init(root, { ...quiet, write: true });
		expect(read(root, "vite.config.ts").match(/caErrorPlugin\(/g)).toHaveLength(1);
	});

	it("uses the #lib import when the app declares it (Kit 3)", () => {
		const root = project({
			"package.json": JSON.stringify({
				devDependencies: { "@sveltejs/kit": "^3.0.0" },
				imports: { "#lib/*": "./src/lib/*" },
			}),
		});
		init(root, { ...quiet, write: true });
		expect(read(root, "src/hooks.server.ts")).toContain('from "#lib/theme.ts"');
	});

	it("never emits $lib on Kit 3 (module_removed_lib): it adds the #lib map instead", () => {
		const root = project({
			"package.json": JSON.stringify({ devDependencies: { "@sveltejs/kit": "^3.0.1" } }),
		});
		init(root, { ...quiet, write: true });
		const hooks = read(root, "src/hooks.server.ts");
		expect(hooks).not.toContain("$lib");
		expect(hooks).toContain('from "#lib/theme.ts"');
	});

	it("uses #lib on Kit 2 too (#515), with a caret, tilde or exact pin", () => {
		for (const range of ["^2.12.0", "2.50.1", "~2.20.0"]) {
			const root = project({
				"package.json": JSON.stringify({ devDependencies: { "@sveltejs/kit": range } }),
			});
			init(root, { ...quiet, write: true });
			expect(read(root, "src/hooks.server.ts")).toContain('from "#lib/theme.ts"');
			expect(JSON.parse(read(root, "package.json")).imports).toEqual({ "#lib/*": "./src/lib/*" });
		}
	});

	it("tells a Kit 3 app to move kit config out of svelte.config.js and extend $app/tsconfig", () => {
		const root = project({
			"package.json": JSON.stringify({ devDependencies: { "@sveltejs/kit": "^3.0.0" } }),
			"svelte.config.js": `export default { kit: { adapter: null } };\n`,
			"tsconfig.json": `{ "extends": "./.svelte-kit/tsconfig.json" }\n`,
		});
		const lines: string[] = [];
		init(root, { log: (l) => lines.push(l) });
		const out = lines.join("\n");
		expect(out).toContain("sveltekit({");
		expect(out).toContain("$app/tsconfig");
		// Never rewrites the user's tsconfig or svelte config on its own.
		expect(read(root, "svelte.config.js")).toBe(`export default { kit: { adapter: null } };\n`);
		expect(read(root, "tsconfig.json")).toBe(`{ "extends": "./.svelte-kit/tsconfig.json" }\n`);
	});

	it("stays quiet about Kit 3 migration on a healthy Kit 3 setup", () => {
		const root = project({
			"package.json": JSON.stringify({
				devDependencies: { "@sveltejs/kit": "^3.0.0" },
				imports: { "#lib/*": "./src/lib/*" },
			}),
			"tsconfig.json": `{ "extends": "$app/tsconfig" }\n`,
		});
		const lines: string[] = [];
		init(root, { log: (l) => lines.push(l) });
		expect(lines.join("\n")).not.toContain("svelte.config.js");
		expect(lines.join("\n")).not.toContain("$app/tsconfig");
	});

	it("never overwrites existing files without --write, and leaves them byte-identical", () => {
		const root = project({
			"package.json": KIT_PKG,
			"vite.config.ts": VITE,
			"src/app.html": APP_HTML,
		});
		const lines: string[] = [];
		init(root, { log: (l) => lines.push(l) });
		expect(read(root, "vite.config.ts")).toBe(VITE);
		expect(read(root, "src/app.html")).toBe(APP_HTML);
		expect(lines.join("\n")).toMatch(/\+\s*caThemePlugin\(theme\)/);
	});

	it("without --write nothing is created: new files are only announced (true dry run)", () => {
		const root = project({ "package.json": KIT_PKG });
		const lines: string[] = [];
		init(root, { log: (l) => lines.push(l) });
		expect(readdirSync(root)).toEqual(["package.json"]);
		const out = lines.join("\n");
		expect(out).toContain("would create  src/lib/theme.ts");
		expect(out).toContain("would create  src/hooks.server.ts");
		expect(out).toContain("Re-run with --write");
		expect(out).not.toContain("Done.");
	});

	it("does not create src/lib/theme.ts when vite and hooks already use a theme from elsewhere", () => {
		const root = project({
			"package.json": KIT_PKG,
			"vite.config.ts": EXT_VITE,
			"src/hooks.server.ts": EXT_HOOKS,
		});
		const lines: string[] = [];
		init(root, { log: (l) => lines.push(l), write: true });
		expect(existsSync(join(root, "src/lib/theme.ts"))).toBe(false);
		expect(read(root, "vite.config.ts")).toBe(EXT_VITE);
		expect(read(root, "src/hooks.server.ts")).toBe(EXT_HOOKS);
		expect(lines.join("\n")).toContain("existing theme");
	});

	it("wires a missing hooks file to the theme vite already imports from elsewhere", () => {
		const root = project({ "package.json": KIT_PKG, "vite.config.ts": EXT_VITE });
		init(root, { ...quiet, write: true });
		expect(existsSync(join(root, "src/lib/theme.ts"))).toBe(false);
		const hooks = read(root, "src/hooks.server.ts");
		expect(hooks).toContain('import { theme } from "@acme/config/theme";');
		expect(hooks).not.toContain("$lib/theme");
	});

	it("wires a missing vite plugin to the theme hooks already imports from elsewhere", () => {
		const root = project({
			"package.json": KIT_PKG,
			"vite.config.ts": VITE,
			"src/hooks.server.ts": EXT_HOOKS,
		});
		init(root, { ...quiet, write: true });
		expect(existsSync(join(root, "src/lib/theme.ts"))).toBe(false);
		const vite = read(root, "vite.config.ts");
		expect(vite).toContain('import { theme } from "@acme/config/theme";');
		expect(vite).not.toContain("./src/lib/theme.ts");
	});

	it("patches existing files with --write and is idempotent", () => {
		const root = project({
			"package.json": KIT_PKG,
			"vite.config.ts": VITE,
			"src/app.html": APP_HTML,
		});
		init(root, { ...quiet, write: true });
		const vite = read(root, "vite.config.ts");
		expect(vite).toContain(
			"plugins: [sveltekit(),\n\t\tcaThemePlugin(theme),\n\t\tcaErrorPlugin({ scaffold: true, theme })\n\t]"
		);
		expect(vite).toContain('import { caErrorPlugin, caThemePlugin } from "@codeatlasdev/ui/vite";');
		expect(read(root, "src/app.html")).toContain("viewport-fit=cover");
		init(root, { ...quiet, write: true });
		expect(read(root, "vite.config.ts")).toBe(vite);
	});

	it("reports a hooks file that already defines handle instead of guessing", () => {
		const hooks = `export const handle = async ({ event, resolve }) => resolve(event);\n`;
		const root = project({ "package.json": KIT_PKG, "src/hooks.server.ts": hooks });
		expect(init(root, { ...quiet, write: true })).toBe(false);
		expect(read(root, "src/hooks.server.ts")).toBe(hooks);
	});

	it("keeps an existing layout's own imports and only adds what is missing", () => {
		const layout = `<script>\n\timport { onMount } from "svelte";\n\tlet { children } = $props();\n</script>\n{@render children()}\n`;
		const root = project({ "package.json": KIT_PKG, "src/routes/+layout.svelte": layout });
		init(root, { ...quiet, write: true });
		const out = read(root, "src/routes/+layout.svelte");
		expect(out.match(/import \{ onMount \}/g)).toHaveLength(1);
		expect(out).toContain("onMount(() => colorScheme.init())");
	});

	it("fails with a message outside a SvelteKit/Astro project", () => {
		const root = project({ "package.json": "{}" });
		expect(init(root, quiet)).toBe(false);
	});
});

describe("init scaffolds SEO and PWA on SvelteKit (#205)", () => {
	const KIT3_PKG = JSON.stringify({ devDependencies: { "@sveltejs/kit": "^3.0.1" } });
	const scaffold = (pkg: string, files: Record<string, string> = {}) => {
		const root = project({ "package.json": pkg, ...files });
		expect(init(root, { ...quiet, write: true, with: ["pwa"] })).toBe(true);
		return root;
	};

	it("writes manifest, robots and sitemap routes that use the seo builders", () => {
		const root = scaffold(KIT_PKG);
		const manifest = read(root, "src/routes/manifest.webmanifest/+server.ts");
		expect(manifest).toContain('from "@codeatlasdev/ui/seo"');
		expect(manifest).toContain("manifest({");
		expect(manifest).toContain("theme,");
		expect(manifest).toContain("export const prerender = true;");
		expect(manifest).toContain("application/manifest+json");
		expect(manifest).toContain('purpose: "maskable"');
		const robots = read(root, "src/routes/robots.txt/+server.ts");
		expect(robots).toContain("robotsTxt({");
		expect(robots).toContain("/sitemap.xml");
		const sitemap = read(root, "src/routes/sitemap.xml/+server.ts");
		expect(sitemap).toContain("sitemapXml(");
		expect(sitemap).toContain("application/xml");
		expect(sitemap).toContain("export const prerender = true;");
	});

	it("Kit 2: service worker at src/service-worker.ts with $service-worker and an offline route", () => {
		const root = scaffold(KIT_PKG);
		const sw = read(root, "src/service-worker.ts");
		expect(sw).toContain('from "$service-worker"');
		expect(sw).toContain("createAppServiceWorker");
		// #1110: an update waits for the app; the worker takes over without being asked only on the first install.
		expect(sw).not.toContain("skipWaiting");
		expect(existsSync(join(root, "src/service-worker"))).toBe(false);
		expect(read(root, "src/routes/offline/+page.svelte")).toContain("<h1>");
		expect(read(root, "src/routes/offline/+page.ts")).toContain("export const prerender = true;");
	});

	it("Kit 3: service worker at src/service-worker/index.ts on $app/service-worker, $app/manifest and $app/env", () => {
		const root = scaffold(KIT3_PKG);
		const sw = read(root, "src/service-worker/index.ts");
		expect(sw).toContain('from "@codeatlasdev/ui/offline/worker"');
		expect(sw).not.toContain("skipWaiting");
		expect(sw).toContain('from "$app/manifest"');
		expect(sw).toContain('from "$app/env"');
		expect(sw).not.toContain("$service-worker");
		// Kit 3 builds the worker with its own tsconfig; forms/navigation/state are invalid there.
		expect(sw).not.toMatch(/\$app\/(forms|navigation|state)/);
		expect(existsSync(join(root, "src/service-worker.ts"))).toBe(false);
	});

	it("puts <Seo> with a canonical in the root layout, and keeps the layout's own code", () => {
		const root = scaffold(KIT_PKG);
		const layout = read(root, "src/routes/+layout.svelte");
		expect(layout).toContain('import { Seo } from "@codeatlasdev/ui/seo";');
		expect(layout).toContain("<Seo");
		expect(layout).toContain("canonical={");
		expect(layout).toContain('manifest="/manifest.webmanifest"');
		expect(layout).toContain("{@render children()}");
		expect(layout).toContain("colorScheme.init()");
	});

	it("adds <Seo> to an existing layout without a Seo, once", () => {
		const layout = `<script>\n\timport { onMount } from "svelte";\n\tlet { children } = $props();\n</script>\n{@render children()}\n`;
		const root = project({ "package.json": KIT_PKG, "src/routes/+layout.svelte": layout });
		init(root, { ...quiet, write: true });
		init(root, { ...quiet, write: true });
		const out = read(root, "src/routes/+layout.svelte");
		expect(out.match(/<Seo\b/g)).toHaveLength(1);
		expect(out.match(/import \{ Seo \}/g)).toHaveLength(1);
	});

	it("never touches routes, worker or layout Seo the app already owns", () => {
		const own = "// mine\n";
		const layout = `<script>\n\timport { Seo } from "@codeatlasdev/ui/seo";\n</script>\n<Seo title="x" canonical="https://a.test/" />\n<slot />\n`;
		const root = project({
			"package.json": KIT3_PKG,
			"src/routes/robots.txt/+server.ts": own,
			"src/routes/sitemap.xml/+server.ts": own,
			"src/routes/manifest.webmanifest/+server.ts": own,
			"src/service-worker/index.ts": own,
			"src/routes/+layout.svelte": layout,
		});
		init(root, { ...quiet, write: true, with: ["pwa"] });
		for (const f of [
			"src/routes/robots.txt/+server.ts",
			"src/routes/sitemap.xml/+server.ts",
			"src/routes/manifest.webmanifest/+server.ts",
			"src/service-worker/index.ts",
		])
			expect(read(root, f)).toBe(own);
		expect(read(root, "src/routes/+layout.svelte").match(/<Seo\b/g)).toHaveLength(1);
	});

	it("tells the app to set its origin and add icons once, and stays quiet on a re-run", () => {
		const root = project({ "package.json": KIT_PKG });
		const first: string[] = [];
		init(root, { log: (l) => first.push(l), write: true, with: ["pwa"] });
		expect(first.join("\n")).toContain("origin");
		expect(first.join("\n")).toContain("static/icons");
		const again: string[] = [];
		init(root, { log: (l) => again.push(l), write: true, with: ["pwa"] });
		expect(again.join("\n")).not.toContain("note ");
		expect(again.join("\n")).toContain("Done.");
	});

	it("sitemap route lists static pages only: no params, groups dropped, no /offline", () => {
		const root = scaffold(KIT_PKG);
		const src = read(root, "src/routes/sitemap.xml/+server.ts");
		const glob = {
			"/src/routes/+page.svelte": 1,
			"/src/routes/(app)/about/+page.svelte": 1,
			"/src/routes/blog/[slug]/+page.svelte": 1,
			"/src/routes/offline/+page.svelte": 1,
		};
		const body = src.match(/const pages = ([\s\S]*?);\n\nexport const GET/)?.[1] ?? "";
		const pages = new Function(
			"import_meta",
			`return ${body.replace('import.meta.glob("/src/routes/**/+page.svelte")', "import_meta")}`
		)(glob);
		expect(pages.sort()).toEqual(["/", "/about"]);
	});

	it("Astro projects get no SvelteKit routes", () => {
		const root = project({ "package.json": JSON.stringify({ dependencies: { astro: "^7.0.0" } }) });
		init(root, { ...quiet, write: true });
		expect(existsSync(join(root, "src/routes"))).toBe(false);
	});
});

describe("init on Astro", () => {
	const ASTRO_PKG = JSON.stringify({ dependencies: { astro: "^7.0.0" } });
	const CONFIG = `import svelte from "@astrojs/svelte";\nimport { defineConfig } from "astro/config";\n\nexport default defineConfig({\n\tintegrations: [svelte()],\n});\n`;
	const LAYOUT = `---\n---\n<html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1" /></head><body><slot /></body></html>\n`;

	it("adds the integration, global.css, viewport and colorScheme.init to existing files", () => {
		const root = project({
			"package.json": ASTRO_PKG,
			"astro.config.mjs": CONFIG,
			"src/layouts/Base.astro": LAYOUT,
		});
		init(root, { ...quiet, write: true });
		expect(read(root, "astro.config.mjs")).toContain("integrations: [caUI(theme), svelte()]");
		expect(read(root, "src/theme.ts")).toContain('from "@codeatlasdev/ui/astro"');
		const layout = read(root, "src/layouts/Base.astro");
		expect(layout).toContain('import "@codeatlasdev/ui/styles/global.css"');
		expect(layout).toContain("viewport-fit=cover");
	});

	// A static Astro site ships no JavaScript of its own: init writes no client <script>, it prints one (#1855).
	it("writes no client script into a new or existing layout, and prints the one to add (#1855)", () => {
		const lines: string[] = [];
		const fresh = project({ "package.json": ASTRO_PKG });
		init(fresh, { log: (l) => lines.push(l), write: true });
		expect(read(fresh, "src/layouts/Base.astro")).not.toContain("<script");
		expect(lines.join("\n")).toContain("bridgeOverlaysToHistory();");

		const existing = project({
			"package.json": ASTRO_PKG,
			"astro.config.mjs": CONFIG,
			"src/layouts/Base.astro": LAYOUT,
		});
		init(existing, { ...quiet, write: true });
		expect(read(existing, "src/layouts/Base.astro")).not.toContain("<script");
	});

	// #273: components do not render in Astro without the Svelte integration.
	describe("the Svelte integration (#273)", () => {
		const REACT = `import react from "@astrojs/react";\nimport { defineConfig } from "astro/config";\n\nexport default defineConfig({\n\tintegrations: [react()],\n});\n`;
		const pkg = (deps: Record<string, string>) =>
			JSON.stringify({ dependencies: { astro: "^7.0.0", ...deps } });

		it("adds svelte() and its import when the config has no Svelte integration", () => {
			const root = project({
				"package.json": pkg({ "@astrojs/react": "^4.0.0", "@astrojs/svelte": "^8.0.0" }),
				"astro.config.mjs": REACT,
			});
			init(root, { ...quiet, write: true });
			const config = read(root, "astro.config.mjs");
			expect(config).toContain('import svelte from "@astrojs/svelte";');
			expect(config).toContain("integrations: [caUI(theme), svelte(), react()]");
		});

		it("leaves an existing svelte() alone", () => {
			const root = project({
				"package.json": pkg({ "@astrojs/svelte": "^8.0.0" }),
				"astro.config.mjs": CONFIG,
			});
			init(root, { ...quiet, write: true });
			expect(read(root, "astro.config.mjs").match(/svelte\(\)/g)).toHaveLength(1);
		});

		it("warns to install @astrojs/svelte when the dependency is missing", () => {
			const root = project({ "package.json": pkg({}), "astro.config.mjs": REACT });
			const lines: string[] = [];
			init(root, { write: true, log: (l) => lines.push(l) });
			expect(lines.join("\n")).toMatch(/note\s+.*@astrojs\/svelte.*astro add svelte/s);
		});

		it("does not warn when @astrojs/svelte is installed", () => {
			const root = project({
				"package.json": pkg({ "@astrojs/svelte": "^8.0.0" }),
				"astro.config.mjs": CONFIG,
			});
			const lines: string[] = [];
			init(root, { write: true, log: (l) => lines.push(l) });
			expect(lines.join("\n")).not.toContain("astro add svelte");
		});
	});
});

describe("migrate", () => {
	const run = (files: Record<string, string>, write = true) => {
		const root = project(files);
		migrate(
			Object.keys(files).map((f) => join(root, f)),
			{ write, cwd: root, log: () => {} }
		);
		return (f: string) => read(root, f);
	};

	it("renames BrandPreset to PresetDefinition in ts, imports and usages", () => {
		const out = run({
			"theme.ts": `import type { BrandPreset } from "@codeatlasdev/ui";\nexport const brand: BrandPreset = { id: "a", color: "#2563eb" };\nconst list: BrandPreset[] = [];\n`,
		});
		const ts = out("theme.ts");
		expect(ts).toContain('import type { PresetDefinition } from "@codeatlasdev/ui";');
		expect(ts).toContain("const brand: PresetDefinition");
		expect(ts).toContain("const list: PresetDefinition[]");
		expect(ts).not.toContain("BrandPreset");
	});

	it("rewrites inside a svelte <script> and keeps the markup untouched", () => {
		const out = run({
			"a.svelte": `<script lang="ts">\n  import type { BrandPreset } from '@codeatlasdev/ui/vite';\n  let { p }: { p: BrandPreset } = $props();\n</script>\n<p>BrandPreset {p.id}</p>\n`,
		});
		const svelte = out("a.svelte");
		expect(svelte).toContain("import type { PresetDefinition } from '@codeatlasdev/ui/vite';");
		expect(svelte).toContain("p: PresetDefinition");
		expect(svelte).toContain("<p>BrandPreset {p.id}</p>");
	});

	it("keeps a leading comment and a second (module) script in a svelte file", () => {
		const out = run({
			"m.svelte": `<script module lang="ts">\n  // shared\n  import type { BrandPreset } from "@codeatlasdev/ui";\n  export type P = BrandPreset;\n</script>\n<script lang="ts">\n  import type { BrandPreset } from "@codeatlasdev/ui";\n  let x: BrandPreset;\n</script>\n`,
		});
		const svelte = out("m.svelte");
		expect(svelte).toContain("// shared");
		expect(svelte).not.toContain("BrandPreset");
		expect(svelte.match(/PresetDefinition/g)).toHaveLength(4);
	});

	it("keeps an alias and leaves same-named things from other packages alone", () => {
		const out = run({
			"b.ts": `import type { BrandPreset as Brand } from "@codeatlasdev/ui";\nimport type { BrandPreset } from "other-lib";\nlet x: Brand;\nlet y: BrandPreset;\n`,
		});
		const ts = out("b.ts");
		expect(ts).toContain('import type { PresetDefinition as Brand } from "@codeatlasdev/ui";');
		expect(ts).toContain('import type { BrandPreset } from "other-lib";');
		expect(ts).toContain("let y: BrandPreset;");
	});

	it("does not touch files without changes, and --write off only reports", () => {
		const src = `import type { BrandPreset } from "@codeatlasdev/ui";\n`;
		const out = run({ "c.ts": src, "d.ts": `export const a = 1;\n` }, false);
		expect(out("c.ts")).toBe(src);
		expect(out("d.ts")).toBe("export const a = 1;\n");
	});
});

describe("migrate: GlassCard, GlassSurface and Row to Card, Surface and Flex", () => {
	const run = (files: Record<string, string>) => {
		const root = project(files);
		migrate(
			Object.keys(files).map((f) => join(root, f)),
			{ write: true, cwd: root, log: () => {} }
		);
		return (f: string) => read(root, f);
	};

	it("rewrites GlassCard to Card material=glass, import, closing tag and props", () => {
		const out = run({
			"a.svelte": `<script lang="ts">\n  import { GlassCard, Button } from '@codeatlasdev/ui';\n</script>\n<GlassCard thickness="thick" tinted glowing title="Team" class="x">\n  <p>Body</p>\n</GlassCard>\n<GlassCard />\n`,
		})("a.svelte");
		expect(out).toContain("import { Card, Button } from '@codeatlasdev/ui';");
		expect(out).toContain(
			'<Card material="glass" elevation={4} tone="brand" glow title="Team" class="x">'
		);
		expect(out).toContain("</Card>");
		expect(out).toContain('<Card material="glass" elevation={3} />');
		expect(out).not.toContain("GlassCard");
	});

	it("maps thickness to elevation and keeps the old default regular (3)", () => {
		const out = run({
			"b.svelte": `<script>\n  import { GlassCard } from '@codeatlasdev/ui';\n</script>\n<GlassCard thickness="ultra-thin" /><GlassCard thickness="regular" /><GlassCard thickness={t} />\n`,
		})("b.svelte");
		expect(out).toContain('<Card material="glass" elevation={1} />');
		expect(out).toContain('<Card material="glass" elevation={3} />');
		// Dynamic thickness has no static mapping: left for a human, with a marker.
		expect(out).toContain("<GlassCard thickness={t} />");
	});

	it("maps static padding to a spacing token and dynamic tinted to a tone expression", () => {
		const out = run({
			"g.svelte": `<script>\n  import { GlassCard } from '@codeatlasdev/ui';\n</script>\n<GlassCard padding="24px" tinted={current}>x</GlassCard>\n<GlassCard padding="13px">y</GlassCard>\n`,
		})("g.svelte");
		expect(out).toContain(
			'<Card material="glass" tone={current ? "brand" : "neutral"} elevation={3} p="6">x</Card>'
		);
		// 13px is not a step of the scale: left for a human.
		expect(out).toContain('<GlassCard padding="13px">y</GlassCard>');
		expect(out).toContain("import { Card, GlassCard } from '@codeatlasdev/ui';");
	});

	it("GlassSurface: refraction (default) becomes liquid, refraction={false} glass", () => {
		const out = run({
			"c.svelte": `<script>\n  import { GlassSurface } from '@codeatlasdev/ui';\n</script>\n<GlassSurface thickness="thin">x</GlassSurface>\n<GlassSurface refraction={false}>y</GlassSurface>\n<GlassSurface>z</GlassSurface>\n`,
		})("c.svelte");
		expect(out).toContain('<Surface material="liquid" elevation={2}>x</Surface>');
		expect(out).toContain('<Surface material="glass" elevation={3}>y</Surface>');
		expect(out).toContain('<Surface material="liquid" elevation={3}>z</Surface>');
		expect(out).toContain("import { Surface } from '@codeatlasdev/ui';");
	});

	it("Row becomes Flex direction=row with token gap; off-scale gaps stay for a human", () => {
		const out = run({
			"d.svelte": `<script>\n  import { Row } from '@codeatlasdev/ui';\n</script>\n<Row gap={8} align="center" wrap>a</Row>\n<Row gap={7}>b</Row>\n`,
		})("d.svelte");
		expect(out).toContain('<Flex gap="2" align="center" wrap>a</Flex>');
		expect(out).toContain("<Row gap={7}>b</Row>");
		expect(out).toContain("import { Flex, Row } from '@codeatlasdev/ui';");
	});

	it("Stack and Grid: px gaps become steps, cols becomes columns, templates stay", () => {
		const out = run({
			"h.svelte": `<script>\n  import { Stack, Grid } from '@codeatlasdev/ui';\n</script>\n<Stack gap={16} align="flex-end" justify="space-between">a</Stack>\n<Stack gap="1.5rem">b</Stack>\n<Grid cols={3} gap={8}>c</Grid>\n<Grid cols="2fr 1fr" gap={20}>d</Grid>\n`,
		})("h.svelte");
		expect(out).toContain('<Stack gap="4" align="end" justify="between">a</Stack>');
		expect(out).toContain('<Stack gap="1.5rem">b</Stack>');
		expect(out).toContain('<Grid columns={3} gap="2">c</Grid>');
		// The gap does not depend on `cols`: a px gap left untouched would become a 4x step.
		expect(out).toContain('<Grid cols="2fr 1fr" gap="5">d</Grid>');
		expect(out).toContain("import { Stack, Grid } from '@codeatlasdev/ui';");
	});

	it("is idempotent: migrated markup is not rewritten again", () => {
		const src = `<script>\n  import { Stack, Card } from '@codeatlasdev/ui';\n</script>\n<Stack gap="4"><Card material="glass" /></Stack>\n`;
		expect(run({ "i.svelte": src })("i.svelte")).toBe(src);
	});

	it("respects an alias and ignores a same-named component from another package", () => {
		const out = run({
			"e.svelte": `<script>\n  import { GlassCard as Panel } from '@codeatlasdev/ui';\n  import { GlassCard } from 'other-lib';\n</script>\n<Panel>a</Panel><GlassCard>b</GlassCard>\n`,
		})("e.svelte");
		expect(out).toContain("import { Card as Panel } from '@codeatlasdev/ui';");
		expect(out).toContain('<Panel material="glass" elevation={3}>a</Panel>');
		expect(out).toContain("<GlassCard>b</GlassCard>");
	});

	it("rewrites a ts import and leaves the file without markup alone", () => {
		const out = run({
			"f.ts": `import { GlassCard } from "@codeatlasdev/ui";\nexport const C = GlassCard;\n`,
		})("f.ts");
		expect(out).toContain('import { Card } from "@codeatlasdev/ui";');
		expect(out).toContain("export const C = Card;");
	});
});

describe("migrate --from 4 --to 5: an app's own pre-paint script (#1794)", () => {
	it("lists html[data-kbd] in app.html and in a stylesheet, with the note on writing data-ca-focus", () => {
		const root = project({
			"src/app.html": `<html>\n<head>\n<style>html[data-kbd] :focus-visible { outline: 2px solid }</style>\n</head>\n</html>\n`,
			"src/app.css": `.x {}\nhtml[data-kbd] .ring { outline: 0 }\n`,
		});
		const lines: string[] = [];
		// The file list `codeatlas-ui migrate` collects, so a file it skips cannot be reported.
		migrate(migrateSources(join(root, "src")), {
			cwd: root,
			from: 4,
			to: 5,
			report: "json",
			log: (l) => lines.push(l),
		});
		const left = JSON.parse(lines.join("\n")).left as {
			id: string;
			file: string;
			line: number;
			note: string;
		}[];
		const kbd = left.filter((l) => l.id === "v5-focus-modality").map((l) => `${l.file}:${l.line}`);
		expect(kbd.sort()).toEqual(["src/app.css:2", "src/app.html:3"]);
		expect(left.find((l) => l.id === "v5-focus-modality")?.note).toContain("data-ca-focus");
		expect(left.find((l) => l.id === "v5-focus-modality")?.note).toContain("own pre-paint script");
	});
});

describe("migrate: report of usages left for a human", () => {
	const SRC = `<script lang="ts">
	import { Grid, Row, Stack } from "@codeatlasdev/ui";
	let gap = 12;
</script>
<Grid cols="repeat(auto-fill, minmax(300px, 1fr))" gap={16}><p>a</p></Grid>
<Stack gap={gap}><p>b</p></Stack>
<Row gap={10} wrap><p>c</p></Row>
<Stack gap={20} align="flex-start"><p>d</p></Stack>
`;
	const go = (src: string, opts: { write?: boolean; strict?: boolean } = {}) => {
		const root = project({ "src/T.svelte": src });
		const lines: string[] = [];
		const ok = migrate([join(root, "src/T.svelte")], {
			write: true,
			...opts,
			cwd: root,
			log: (l) => lines.push(l),
		});
		return { ok, out: lines.join("\n"), file: read(root, "src/T.svelte") };
	};

	it("lists each left usage with file:line, the reason and the recipe", () => {
		const { out } = go(SRC);
		expect(out).toContain("left 2 usages:");
		expect(out).toContain("src/T.svelte:5 Grid: cols is a template string");
		expect(out).toContain("write grid-template-columns in a class");
		expect(out).toContain("src/T.svelte:6 Stack: dynamic gap");
		expect(out).toContain("use a step string");
	});

	it("still converts the gap of a Grid whose cols template is left", () => {
		const { file } = go(SRC);
		expect(file).toContain('<Grid cols="repeat(auto-fill, minmax(300px, 1fr))" gap="4">');
		expect(file).toContain("<Stack gap={gap}>");
		expect(file).toContain('<Flex gap="2.5" wrap>');
	});

	it("keeps exit 0 by default and fails with strict", () => {
		expect(go(SRC).ok).toBe(true);
		expect(go(SRC, { strict: true }).ok).toBe(false);
		expect(
			go(`<script>import { Stack } from "@codeatlasdev/ui";</script>\n<Stack gap={8}>x</Stack>\n`, {
				strict: true,
			}).ok
		).toBe(true);
	});

	it("reports without --write too, and says nothing when everything migrated", () => {
		expect(go(SRC, { write: false }).out).toContain("src/T.svelte:6 Stack: dynamic gap");
		const clean = go(
			`<script>import { Stack } from "@codeatlasdev/ui";</script>\n<Stack gap={8}>x</Stack>\n`
		);
		expect(clean.out).not.toContain("left ");
	});
});

describe("init leaves the next agent instructions (#384)", () => {
	const START = "<!-- codeatlas-ui:start -->";
	const END = "<!-- codeatlas-ui:end -->";

	it("creates AGENTS.md with the consumer guide between markers", () => {
		const root = project({ "package.json": KIT_PKG });
		init(root, { ...quiet, write: true });
		const md = read(root, "AGENTS.md");
		expect(md).toContain(START);
		expect(md).toContain("https://ui.codeatlas.com.br/llms.txt");
		expect(md).toContain("get_component");
		expect(md).not.toContain("bun run issue:start");
		expect(md.indexOf(START)).toBeLessThan(md.indexOf(END));
	});

	it("appends the block to an existing AGENTS.md without touching the rest", () => {
		const root = project({ "package.json": KIT_PKG, "AGENTS.md": "# Acme\n\nUse pnpm.\n" });
		init(root, { ...quiet, write: true });
		const md = read(root, "AGENTS.md");
		expect(md.startsWith("# Acme\n\nUse pnpm.\n")).toBe(true);
		expect(md).toContain(START);
	});

	it("is idempotent and replaces only what sits between the markers", () => {
		const root = project({
			"package.json": KIT_PKG,
			"AGENTS.md": `# Acme\n\n${START}\nold text\n${END}\n\nKeep me.\n`,
		});
		init(root, { ...quiet, write: true });
		const once = read(root, "AGENTS.md");
		expect(once).not.toContain("old text");
		expect(once).toContain("Keep me.");
		init(root, { ...quiet, write: true });
		expect(read(root, "AGENTS.md")).toBe(once);
	});

	it("routes to the skill and states the definition of done, once, however often it runs (#1586)", () => {
		const root = project({ "package.json": KIT_PKG });
		init(root, { ...quiet, write: true });
		init(root, { ...quiet, write: true });
		const md = read(root, "AGENTS.md");
		expect(md.match(/<!-- codeatlas-ui:start -->/g)).toHaveLength(1);
		for (const word of [
			"`codeatlas-ui` skill",
			"`check_svelte`",
			"`audit_screen`",
			"At most 3 rounds",
			"Made / Decisions / Checked / Left open",
		])
			expect(md, word).toContain(word);
	});

	it("with agents, also wires them (the files init --agents writes) and stays idempotent (#1596)", () => {
		const root = project({ "package.json": KIT_PKG });
		const lines: string[] = [];
		const log = (l: string) => lines.push(l);
		expect(init(root, { log, write: true, agents: ["cursor"] })).toBe(true);
		for (const f of [
			".cursor/mcp.json",
			".cursor/hooks.json",
			".agents/skills/codeatlas-ui/SKILL.md",
		])
			expect(existsSync(join(root, f)), f).toBe(true);
		const before = read(root, ".cursor/hooks.json");
		lines.length = 0;
		init(root, { log, write: true, agents: ["cursor"] });
		expect(read(root, ".cursor/hooks.json")).toBe(before);
		expect(lines.join("\n")).not.toMatch(/\b(create|patch|update)\b/);
		expect(init(root, { ...quiet, agents: ["nope"] })).toBe(false);
	}, 15000);

	it("is a dry run without --write", () => {
		const root = project({ "package.json": KIT_PKG });
		init(root, quiet);
		expect(existsSync(join(root, "AGENTS.md"))).toBe(false);
	});

	it("writes it on Astro too", () => {
		const root = project({ "package.json": JSON.stringify({ dependencies: { astro: "^5.0.0" } }) });
		init(root, { ...quiet, write: true });
		expect(read(root, "AGENTS.md")).toContain(START);
	});
});

describe("init --with lint,e2e (#383)", () => {
	const base = () => project({ "package.json": KIT_PKG, "vite.config.ts": VITE });
	const withFlags = (root: string, features: string[], write = true) =>
		init(root, { ...quiet, write, with: features });

	it("without --with nothing about lint or e2e is written", () => {
		const root = base();
		init(root, { ...quiet, write: true });
		expect(existsSync(join(root, "playwright.config.ts"))).toBe(false);
		expect(Object.keys(JSON.parse(read(root, "package.json")).scripts)).toEqual(["prepare"]);
	});

	it("lint adds the ui guard and ca-selector scripts, with no dependency the app lacks", () => {
		const root = base();
		expect(withFlags(root, ["lint"])).toBe(true);
		const pkg = JSON.parse(read(root, "package.json"));
		expect(pkg.scripts["lint:ui"]).toBe("codeatlas-ui lint src");
		expect(pkg.scripts["check:ca"]).toBe("codeatlas-ui workarounds --strict src");
		expect(read(root, "ui-guard.config.json")).toContain('"allow"');
	});

	it("e2e writes a playwright config with the 390/768/1280 matrix and an axe spec per route", () => {
		const root = base();
		expect(withFlags(root, ["e2e"])).toBe(true);
		const cfg = read(root, "playwright.config.ts");
		for (const w of ["390", "768", "1280"]) expect(cfg).toContain(w);
		const spec = read(root, "e2e/a11y.spec.ts");
		expect(spec).toContain("AxeBuilder");
		expect(spec).toContain('"/"');
		const pkg = JSON.parse(read(root, "package.json"));
		expect(pkg.scripts["test:e2e"]).toBe("playwright test");
		expect(pkg.devDependencies["@playwright/test"]).toBeDefined();
		expect(pkg.devDependencies["@axe-core/playwright"]).toBeDefined();
	});

	it("is idempotent and never overwrites an existing script or file", () => {
		const root = project({
			"package.json": JSON.stringify({
				devDependencies: { "@sveltejs/kit": "^2.0.0" },
				scripts: { "lint:ui": "my-guard" },
			}),
			"vite.config.ts": VITE,
			"playwright.config.ts": "// mine\n",
		});
		withFlags(root, ["lint", "e2e"]);
		withFlags(root, ["lint", "e2e"]);
		expect(JSON.parse(read(root, "package.json")).scripts["lint:ui"]).toBe("my-guard");
		expect(read(root, "playwright.config.ts")).toBe("// mine\n");
	});

	it("rejects a feature it does not know instead of ignoring it", () => {
		const root = base();
		const lines: string[] = [];
		expect(init(root, { write: true, with: ["lint", "nope"], log: (l) => lines.push(l) })).toBe(
			false
		);
		expect(lines.join("\n")).toContain('unknown --with value "nope"');
	});

	it("without --write it only reports what it would add", () => {
		const root = base();
		withFlags(root, ["lint", "e2e"], false);
		expect(existsSync(join(root, "playwright.config.ts"))).toBe(false);
		expect(JSON.parse(read(root, "package.json")).scripts).toBeUndefined();
	});
});

describe("init scaffolds an app that builds and lints out of the box (#475)", () => {
	const KIT3 = { "@sveltejs/kit": "^3.1.0" };
	const pkg = (dev: Record<string, string>, extra: Record<string, unknown> = {}) =>
		JSON.stringify({ devDependencies: dev, ...extra });
	const run = (root: string, opts: { with?: string[]; write?: boolean } = {}) => {
		const lines: string[] = [];
		const ok = init(root, { write: true, ...opts, log: (l) => lines.push(l) });
		return { ok, out: lines.join("\n") };
	};
	const svelteFiles = (root: string, dir = "src"): string[] =>
		readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) =>
			e.isDirectory()
				? svelteFiles(root, `${dir}/${e.name}`)
				: e.name.endsWith(".svelte")
					? [`${dir}/${e.name}`]
					: []
		);

	describe("#lib imports map (Kit 3)", () => {
		it("adds imports { #lib/* } to package.json when the app has none, and imports through it", () => {
			const root = project({ "package.json": pkg(KIT3) });
			run(root);
			expect(JSON.parse(read(root, "package.json")).imports).toEqual({
				"#lib/*": "./src/lib/*",
			});
			expect(read(root, "src/hooks.server.ts")).toContain('from "#lib/theme.ts"');
		});

		it("keeps an imports map the app already has and only adds #lib/*", () => {
			const root = project({
				"package.json": pkg(KIT3, { imports: { "#db": "./src/db.ts" } }),
			});
			run(root);
			expect(JSON.parse(read(root, "package.json")).imports).toEqual({
				"#db": "./src/db.ts",
				"#lib/*": "./src/lib/*",
			});
		});

		it("adds the #lib map on Kit 2 as well, so the recipes' #lib imports build (#515)", () => {
			const root = project({ "package.json": pkg({ "@sveltejs/kit": "^2.70.0" }) });
			run(root);
			expect(JSON.parse(read(root, "package.json")).imports).toEqual({ "#lib/*": "./src/lib/*" });
			expect(read(root, "src/hooks.server.ts")).toContain('from "#lib/theme.ts"');
		});

		it("is a dry run without --write", () => {
			const root = project({ "package.json": pkg(KIT3) });
			const before = read(root, "package.json");
			run(root, { write: false });
			expect(read(root, "package.json")).toBe(before);
		});
	});

	describe("PWA and SEO files are opt-in (--with pwa)", () => {
		const PWA_FILES = [
			"src/routes/manifest.webmanifest/+server.ts",
			"src/routes/robots.txt/+server.ts",
			"src/routes/sitemap.xml/+server.ts",
			"src/routes/offline/+page.svelte",
			"src/routes/offline/+page.ts",
			"src/service-worker/index.ts",
		];

		it("a plain init writes none of them and no manifest link in the layout", () => {
			const root = project({ "package.json": pkg(KIT3) });
			const { ok, out } = run(root);
			expect(ok).toBe(true);
			for (const f of PWA_FILES) expect(existsSync(join(root, f))).toBe(false);
			const layout = read(root, "src/routes/+layout.svelte");
			expect(layout).not.toContain("manifest");
			expect(layout).toContain("<Seo");
			expect(out).not.toContain("static/icons");
			expect(out).not.toContain("service-worker");
		});

		it("--with pwa writes the whole set and links the manifest from <Seo>", () => {
			const root = project({ "package.json": pkg(KIT3) });
			expect(run(root, { with: ["pwa"] }).ok).toBe(true);
			for (const f of PWA_FILES) expect(existsSync(join(root, f))).toBe(true);
			expect(read(root, "src/routes/+layout.svelte")).toContain('manifest="/manifest.webmanifest"');
		});

		it("--with pwa on Kit 2 writes src/service-worker.ts", () => {
			const root = project({ "package.json": pkg({ "@sveltejs/kit": "^2.70.0" }) });
			run(root, { with: ["pwa"] });
			expect(existsSync(join(root, "src/service-worker.ts"))).toBe(true);
			expect(existsSync(join(root, "src/service-worker"))).toBe(false);
		});

		it("adding pwa to an app init already set up keeps the manifest importing the app theme", () => {
			const root = project({ "package.json": pkg(KIT3) });
			run(root);
			const again = run(root, { with: ["pwa"] });
			expect(again.out).not.toContain("the app already imports its theme");
			expect(read(root, "src/routes/manifest.webmanifest/+server.ts")).toContain(
				'from "#lib/theme.ts"'
			);
			expect(read(root, "src/routes/+layout.svelte")).toContain('manifest="/manifest.webmanifest"');
		});

		it("pwa is a known --with value and combines with lint,e2e", () => {
			const root = project({ "package.json": pkg(KIT3) });
			expect(run(root, { with: ["lint", "pwa"] }).ok).toBe(true);
			expect(existsSync(join(root, "ui-guard.config.json"))).toBe(true);
			expect(existsSync(join(root, "src/routes/offline/+page.svelte"))).toBe(true);
		});

		it("--with pwa on Kit 3 adds prerender.handleUnseenRoutes to the vite config it creates", () => {
			const root = project({ "package.json": pkg(KIT3) });
			run(root, { with: ["pwa"] });
			expect(read(root, "vite.config.ts")).toContain('handleUnseenRoutes: "ignore"');
		});

		it("--with pwa tells the app the real origin mechanism per Kit major", () => {
			const k3 = project({ "package.json": pkg(KIT3) });
			const out3 = run(k3, { with: ["pwa"] }).out;
			expect(out3).toContain("sveltekit({ paths: { origin:");
			const k2 = project({ "package.json": pkg({ "@sveltejs/kit": "^2.70.0" }) });
			const out2 = run(k2, { with: ["pwa"] }).out;
			expect(out2).toContain("prerender: { origin:");
			expect(out2).not.toContain("kit.paths.origin");
			expect(out2).not.toContain("paths: { origin");
		});
	});

	describe("what init writes passes its own lint", () => {
		for (const [name, dev, withs] of [
			["Kit 3", KIT3, []],
			["Kit 3 with pwa", KIT3, ["pwa"]],
			["Kit 2", { "@sveltejs/kit": "^2.70.0" }, []],
			["Kit 2 with pwa", { "@sveltejs/kit": "^2.70.0" }, ["pwa"]],
		] as const) {
			it(`${name}: codeatlas-ui lint finds nothing in src`, () => {
				const root = project({ "package.json": pkg(dev) });
				run(root, { with: [...withs] });
				const files = svelteFiles(root);
				expect(files).toContain("src/routes/+layout.svelte");
				const found = files.flatMap((f) => guardSource(f, read(root, f)));
				expect(found).toEqual([]);
			});
		}

		it("keeps the copy in src/lib/messages.ts, which the layout title reads", () => {
			const root = project({ "package.json": pkg(KIT3) });
			run(root, { with: ["pwa"] });
			const messages = read(root, "src/lib/messages.ts");
			expect(messages).toContain("export const m");
			expect(messages).toContain("appTitle");
			expect(read(root, "src/routes/+layout.svelte")).toContain("m.appTitle");
			expect(read(root, "src/routes/+layout.svelte")).toContain('from "#lib/messages.ts"');
			expect(read(root, "src/routes/offline/+page.svelte")).toContain("m.offline.title");
		});

		it("Kit 2 imports the messages through #lib (#515)", () => {
			const root = project({ "package.json": pkg({ "@sveltejs/kit": "^2.70.0" }) });
			run(root);
			expect(read(root, "src/routes/+layout.svelte")).toContain('from "#lib/messages.ts"');
		});

		it("keeps an existing messages module and a layout title the app wrote", () => {
			const root = project({
				"package.json": pkg(KIT3),
				"src/lib/messages.ts": "// mine\nexport const m = { appTitle: 'x', offline: {} };\n",
			});
			run(root);
			expect(read(root, "src/lib/messages.ts")).toStartWith("// mine");
		});
	});

	describe("messages.ts only carries the keys the setup uses (#491)", () => {
		it("writes no offline keys without --with pwa, and adds them with it", () => {
			const plain = project({ "package.json": pkg(KIT3) });
			run(plain);
			const messages = read(plain, "src/lib/messages.ts");
			expect(messages).toContain("appTitle");
			expect(messages).not.toContain("offline");
			const pwa = project({ "package.json": pkg(KIT3) });
			run(pwa, { with: ["pwa"] });
			expect(read(pwa, "src/lib/messages.ts")).toContain("offline");
		});

		it("adding pwa to an app init already set up adds the offline keys the page reads", () => {
			const root = project({ "package.json": pkg(KIT3) });
			run(root);
			run(root, { with: ["pwa"] });
			const messages = read(root, "src/lib/messages.ts");
			expect(messages).toContain("offline");
			expect(messages).toContain("appTitle");
		});
	});

	describe("prepare script (#491)", () => {
		it("adds prepare: svelte-kit sync (svelte-check needs it on a fresh Kit 3 app)", () => {
			const root = project({ "package.json": pkg(KIT3, { scripts: { dev: "vite dev" } }) });
			run(root);
			const scripts = JSON.parse(read(root, "package.json")).scripts;
			expect(scripts.prepare).toBe("svelte-kit sync");
			expect(scripts.dev).toBe("vite dev");
		});

		it("adds it to a package.json without scripts, on Kit 2 as well", () => {
			const root = project({ "package.json": pkg({ "@sveltejs/kit": "^2.70.0" }) });
			run(root);
			expect(JSON.parse(read(root, "package.json")).scripts.prepare).toBe("svelte-kit sync");
		});

		it("keeps a prepare script the app already has", () => {
			const root = project({
				"package.json": pkg(KIT3, { scripts: { prepare: "husky && svelte-kit sync" } }),
			});
			run(root);
			expect(JSON.parse(read(root, "package.json")).scripts.prepare).toBe(
				"husky && svelte-kit sync"
			);
		});

		it("is a dry run without --write", () => {
			const root = project({ "package.json": pkg(KIT3) });
			const before = read(root, "package.json");
			run(root, { write: false });
			expect(read(root, "package.json")).toBe(before);
		});
	});

	describe("adapter-static", () => {
		const STATIC3 = { ...KIT3, "@sveltejs/adapter-static": "^4.0.0" };
		const STATIC2 = { "@sveltejs/kit": "^2.70.0", "@sveltejs/adapter-static": "^3.0.0" };

		it("excludes the adapter output from tsconfig (svelte-check would scan build/)", () => {
			const root = project({
				"package.json": pkg(STATIC3),
				"tsconfig.json": `{ "extends": "$app/tsconfig" }\n`,
			});
			run(root);
			const ts = JSON.parse(read(root, "tsconfig.json"));
			expect(ts.extends).toBe("$app/tsconfig");
			expect(ts.exclude).toContain("build");
		});

		it("honours a custom pages/assets dir and keeps the exclude entries the app has", () => {
			const root = project({
				"package.json": pkg(STATIC3),
				"vite.config.ts": `import adapter from "@sveltejs/adapter-static";\nimport { sveltekit } from "@sveltejs/kit/vite";\nexport default { plugins: [sveltekit({ adapter: adapter({ pages: "dist" }) })] };\n`,
				"tsconfig.json": `{ "extends": "$app/tsconfig", "exclude": ["mine"] }\n`,
			});
			run(root);
			const ts = JSON.parse(read(root, "tsconfig.json"));
			expect(ts.exclude).toEqual(expect.arrayContaining(["mine", "dist"]));
		});

		it("does not touch tsconfig without adapter-static", () => {
			const tsconfig = `{ "extends": "$app/tsconfig" }\n`;
			const root = project({ "package.json": pkg(KIT3), "tsconfig.json": tsconfig });
			run(root);
			expect(read(root, "tsconfig.json")).toBe(tsconfig);
		});

		it("writes prerender = true into src/routes/+layout.ts, and never overwrites one", () => {
			const root = project({ "package.json": pkg(STATIC3) });
			run(root);
			expect(read(root, "src/routes/+layout.ts")).toContain("export const prerender = true;");
			const own = project({
				"package.json": pkg(STATIC2),
				"src/routes/+layout.ts": "export const ssr = false;\n",
			});
			run(own);
			expect(read(own, "src/routes/+layout.ts")).toContain("export const prerender = true;");
			expect(read(own, "src/routes/+layout.ts")).toContain("export const ssr = false;");
		});

		it("is not written without adapter-static", () => {
			const root = project({ "package.json": pkg(KIT3) });
			run(root);
			expect(existsSync(join(root, "src/routes/+layout.ts"))).toBe(false);
		});

		it("states which adapter-static major pairs with the installed Kit", () => {
			const k3 = project({
				"package.json": pkg({ ...KIT3, "@sveltejs/adapter-static": "^3.0.0" }),
			});
			expect(run(k3).out).toContain("@sveltejs/adapter-static@4");
			const k2 = project({
				"package.json": pkg({ "@sveltejs/kit": "^2.70.0", "@sveltejs/adapter-static": "^4.0.0" }),
			});
			expect(run(k2).out).toContain("@sveltejs/adapter-static@3");
			const ok = project({ "package.json": pkg(STATIC3) });
			expect(run(ok).out).not.toContain("adapter-static@");
		});
	});

	describe("a bare app gets the files init used to skip", () => {
		it("creates vite.config.ts, src/app.html and tsconfig.json when they are missing", () => {
			const root = project({ "package.json": pkg(KIT3) });
			const { ok, out } = run(root);
			expect(ok).toBe(true);
			expect(out).not.toContain("(not found)");
			const vite = read(root, "vite.config.ts");
			expect(vite).toContain("sveltekit()");
			expect(vite).toContain("caThemePlugin(theme)");
			expect(vite).toContain("caErrorPlugin(");
			expect(vite).toContain('from "./src/lib/theme.ts"');
			expect(read(root, "src/app.html")).toContain("viewport-fit=cover");
			expect(read(root, "src/app.html")).toContain("%sveltekit.body%");
			expect(JSON.parse(read(root, "tsconfig.json")).extends).toBe("$app/tsconfig");
		});

		it("the created app.html has no inline style on the body wrapper", () => {
			const root = project({ "package.json": pkg(KIT3) });
			run(root);
			expect(read(root, "src/app.html")).not.toContain("style=");
		});

		it("Kit 2 tsconfig extends the generated .svelte-kit/tsconfig.json", () => {
			const root = project({ "package.json": pkg({ "@sveltejs/kit": "^2.70.0" }) });
			run(root);
			expect(JSON.parse(read(root, "tsconfig.json")).extends).toBe("./.svelte-kit/tsconfig.json");
		});

		it("Kit 2 tsconfig allows .ts imports (vite.config imports the theme with its extension) and skips lib checks", () => {
			const root = project({ "package.json": pkg({ "@sveltejs/kit": "^2.70.0" }) });
			run(root);
			expect(JSON.parse(read(root, "tsconfig.json")).compilerOptions).toEqual({
				allowImportingTsExtensions: true,
				noEmit: true,
				skipLibCheck: true,
			});
		});

		it("adds those options to an existing Kit 2 tsconfig and keeps the app's own", () => {
			const root = project({
				"package.json": pkg({ "@sveltejs/kit": "^2.70.0" }),
				"tsconfig.json": `{ "extends": "./.svelte-kit/tsconfig.json", "compilerOptions": { "strict": true, "skipLibCheck": false } }\n`,
			});
			run(root);
			expect(JSON.parse(read(root, "tsconfig.json")).compilerOptions).toEqual({
				strict: true,
				skipLibCheck: false,
				allowImportingTsExtensions: true,
				noEmit: true,
			});
		});

		it("Kit 3 tsconfig stays the bare $app/tsconfig extends (it already sets them)", () => {
			const root = project({ "package.json": pkg(KIT3) });
			run(root);
			expect(JSON.parse(read(root, "tsconfig.json")).compilerOptions).toBeUndefined();
		});

		it("a second run changes nothing", () => {
			const root = project({ "package.json": pkg(KIT3) });
			run(root);
			const { out } = run(root);
			expect(out).not.toMatch(/^\s+(create|patch)\s/m);
		});

		it("the vite config it creates puts the adapter into sveltekit() on Kit 3 when adapter-static is present", () => {
			const root = project({
				"package.json": pkg({ ...KIT3, "@sveltejs/adapter-static": "^4.0.0" }),
			});
			run(root);
			const vite = read(root, "vite.config.ts");
			expect(vite).toContain('import adapter from "@sveltejs/adapter-static"');
			expect(vite).toContain("sveltekit({ adapter: adapter() })");
		});

		it("Kit 2 puts the adapter in svelte.config.js, which the app owns: vite stays plain", () => {
			const root = project({ "package.json": pkg({ "@sveltejs/kit": "^2.70.0" }) });
			run(root);
			expect(read(root, "vite.config.ts")).toContain("sveltekit()");
			expect(existsSync(join(root, "svelte.config.js"))).toBe(false);
		});

		describe("Kit 2 svelte.config.js with adapter-static (#516)", () => {
			const STATIC2 = { "@sveltejs/kit": "^2.70.0", "@sveltejs/adapter-static": "^3.0.0" };

			it("creates it with the adapter when the app has none", () => {
				const root = project({ "package.json": pkg(STATIC2) });
				run(root);
				const cfg = read(root, "svelte.config.js");
				expect(cfg).toContain('import adapter from "@sveltejs/adapter-static"');
				expect(cfg).toContain("adapter: adapter()");
				expect(cfg).toContain("vitePreprocess");
				expect(read(root, "vite.config.ts")).toContain("sveltekit()");
			});

			it("patches an existing config that has no adapter, keeping the app's options", () => {
				const root = project({
					"package.json": pkg(STATIC2),
					"svelte.config.js": `import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";\n\nexport default {\n\tpreprocess: vitePreprocess(),\n\tkit: {\n\t\talias: { $x: "src/x" },\n\t},\n};\n`,
				});
				run(root);
				const cfg = read(root, "svelte.config.js");
				expect(cfg).toContain('import adapter from "@sveltejs/adapter-static"');
				expect(cfg).toMatch(/kit:\s*\{\s*adapter: adapter\(\),/);
				expect(cfg).toContain('alias: { $x: "src/x" }');
			});

			it("leaves a config that already wires an adapter alone", () => {
				const mine = `import adapter from "@sveltejs/adapter-static";\nexport default { kit: { adapter: adapter({ fallback: "200.html" }) } };\n`;
				const root = project({ "package.json": pkg(STATIC2), "svelte.config.js": mine });
				run(root);
				expect(read(root, "svelte.config.js")).toBe(mine);
			});

			it("does not create one on Kit 3, which ignores it", () => {
				const root = project({
					"package.json": pkg({ ...KIT3, "@sveltejs/adapter-static": "^4.0.0" }),
				});
				run(root);
				expect(existsSync(join(root, "svelte.config.js"))).toBe(false);
			});
		});
	});
});
