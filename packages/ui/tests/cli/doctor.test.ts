import { afterAll, describe, expect, it } from "bun:test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { type Finding, runDoctor } from "../../src/cli/doctor.ts";
import { cleanTmp, tmpDir } from "../_helpers/tmp";

afterAll(cleanTmp);

const project = (files: Record<string, string>) => {
	const dir = tmpDir("ca-doctor-");
	for (const [p, c] of Object.entries(files)) {
		mkdirSync(dirname(join(dir, p)), { recursive: true });
		writeFileSync(join(dir, p), c);
	}
	return dir;
};
const pkg = (deps: Record<string, string>) => JSON.stringify({ dependencies: deps });
const run = (
	files: Record<string, string>,
	opts: { fix?: boolean; sheetOf?: ReadonlyMap<string, string> } = {}
) => {
	const dir = project(files);
	const lines: string[] = [];
	const result = runDoctor(dir, { ...opts, log: (l) => lines.push(l) });
	const ids = (result.findings as Finding[]).map((f) => f.id);
	return { dir, ...result, ids, out: lines.join("\n") };
};

const HEALTHY = {
	"package.json": JSON.stringify({
		dependencies: { "@codeatlasdev/ui": "^4.6.0", svelte: "^5.40.0", "@sveltejs/kit": "^2.20.0" },
		scripts: {
			"lint:ui": "codeatlas-ui lint src",
			"check:ca": "codeatlas-ui workarounds --strict src",
		},
	}),
	"vite.config.ts": `import { caThemePlugin, caErrorPlugin } from "@codeatlasdev/ui/vite";\nexport default { plugins: [caThemePlugin(theme), caErrorPlugin({ scaffold: true, theme })] };\n`,
	"src/hooks.server.ts": `import { caThemeHandle, createErrorHandler } from "@codeatlasdev/ui/kit";\nexport const handle = caThemeHandle(theme);\nexport const handleError = createErrorHandler();\n`,
	"src/app.html": `<html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content" /></head></html>`,
	"src/routes/+layout.svelte": `<script>import "@codeatlasdev/ui/styles/global.css";</script>\n`,
};

describe("doctor", () => {
	it("flags a class of an opt-in sheet the app never imports (#1856)", () => {
		const sheetOf = new Map([["ca-clamp", "@codeatlasdev/ui/styles/text.css"]]);
		const page = { "src/routes/+page.svelte": '<h1>Hi</h1>\n<p class="ca-clamp">x</p>\n' };
		const f = run({ ...HEALTHY, ...page }, { sheetOf }).findings.find(
			(x) => x.id === "sheet-import"
		);
		expect(f).toMatchObject({ file: "src/routes/+page.svelte", line: 2, level: "error" });
		const imported = {
			...HEALTHY,
			...page,
			"src/app.css": '@import "@codeatlasdev/ui/styles/text.css";\n',
		};
		expect(run(imported, { sheetOf }).ids).not.toContain("sheet-import");
	});

	it("a wired project has no findings and exits 0", () => {
		const r = run(HEALTHY);
		expect(r.findings).toEqual([]);
		expect(r.code).toBe(0);
		expect(r.out).toContain("no problems");
	});

	it("flags a Svelte below the peer range, with the fix", () => {
		const r = run({
			...HEALTHY,
			"package.json": pkg({
				"@codeatlasdev/ui": "^4.6.0",
				svelte: "^5.10.0",
				"@sveltejs/kit": "^2.20.0",
			}),
		});
		const f = r.findings.find((x) => x.id === "peer-svelte");
		expect(f?.level).toBe("error");
		expect(f?.fix).toContain("svelte@^5.33");
		expect(r.code).toBe(1);
	});

	it("flags a Kit version outside 2.12 or 3", () => {
		const r = run({
			...HEALTHY,
			"package.json": pkg({
				"@codeatlasdev/ui": "^4.6.0",
				svelte: "^5.40.0",
				"@sveltejs/kit": "^1.30.0",
			}),
		});
		expect(r.ids).toContain("peer-kit");
	});

	it("asks for the optional peer a used feature needs", () => {
		const r = run({
			...HEALTHY,
			"src/routes/+page.svelte": `<script>import { DataTable } from "@codeatlasdev/ui/table";\nimport { LineChart } from "@codeatlasdev/ui/charts";</script>\n`,
		});
		const peers = r.findings.filter((f) => f.id === "optional-peer");
		expect(peers.map((f) => f.message).join("\n")).toContain("@tanstack/svelte-table");
		expect(peers.map((f) => f.message).join("\n")).toContain("echarts");
		expect(peers[0].file).toBe("src/routes/+page.svelte");
		expect(peers[0].line).toBe(1);
	});

	it("says so when the icons package is imported and not installed (#2797)", () => {
		const r = run({
			...HEALTHY,
			"bun.lock": "",
			"src/a.svelte": `<script>import { Plus } from "@lucide/svelte";</script>\n`,
		});
		const found = r.findings.find((f) => f.id === "optional-peer");
		expect(found?.fix).toBe("bun add @lucide/svelte");
		expect(found?.file).toBe("src/a.svelte");
		const installed = run({
			...HEALTHY,
			"node_modules/@lucide/svelte/package.json": "{}",
			"src/a.svelte": `<script>import Plus from "@lucide/svelte/icons/plus";</script>\n`,
		});
		expect(installed.ids).not.toContain("optional-peer");
	});

	it("names the peer and the install command of every entry that needs one (#1621)", () => {
		const r = run({
			...HEALTHY,
			"src/a.svelte": `<script>import { Highlight } from "@codeatlasdev/ui/code";\nimport { Md } from "@codeatlasdev/ui/markdown";</script>\n`,
			"src/b.ts": `import { expectNoA11yViolations } from "@codeatlasdev/ui/testing";\nimport { detect } from "@codeatlasdev/ui/testing/detectors";\n`,
		});
		const peers = r.findings.filter((f) => f.id === "optional-peer");
		expect(peers.map((f) => `${f.file}:${f.line} ${f.fix}`).sort()).toEqual([
			"src/a.svelte:1 bun add shiki",
			"src/a.svelte:2 bun add shiki",
			"src/b.ts:1 bun add axe-core",
		]);
		// `/markdown` builds without shiki (#2428): a note, not an error.
		expect(peers.find((f) => f.line === 2)).toMatchObject({
			level: "warn",
			message: expect.stringContaining("plain text"),
		});
	});

	it("asks for the install when the peer is listed in package.json but not in node_modules (#1633)", () => {
		const r = run({
			...HEALTHY,
			"bun.lock": "",
			"package.json": pkg({
				"@codeatlasdev/ui": "^4.6.0",
				svelte: "^5.40.0",
				"@sveltejs/kit": "^2.20.0",
				echarts: "^6.0.0",
			}),
			"src/a.svelte": `<script>import { LineChart } from "@codeatlasdev/ui/charts";</script>\n`,
		});
		const peer = r.findings.find((f) => f.id === "optional-peer");
		expect(peer?.message).toContain("listed in package.json but not installed");
		expect(peer?.fix).toBe("bun install");
		expect(peer?.file).toBe("src/a.svelte");
	});

	it("asks for the add command of the project's package manager when the peer is not listed", () => {
		const r = run({
			...HEALTHY,
			"pnpm-lock.yaml": "",
			"src/a.svelte": `<script>import { LineChart } from "@codeatlasdev/ui/charts";</script>\n`,
		});
		expect(r.findings.find((f) => f.id === "optional-peer")?.fix).toBe("pnpm add echarts");
	});

	it("does not ask for a peer that is installed in node_modules but not listed", () => {
		const r = run({
			...HEALTHY,
			"node_modules/echarts/package.json": "{}",
			"src/a.svelte": `<script>import { LineChart } from "@codeatlasdev/ui/charts";</script>\n`,
		});
		expect(r.ids).not.toContain("optional-peer");
	});

	it("does not ask for a peer that is already installed", () => {
		const r = run({
			...HEALTHY,
			"package.json": pkg({
				"@codeatlasdev/ui": "^4.6.0",
				svelte: "^5.40.0",
				"@sveltejs/kit": "^2.20.0",
				"@tanstack/svelte-table": "^9.2.4",
			}),
			"node_modules/@tanstack/svelte-table/package.json": "{}",
			"src/a.svelte": `<script>import { DataTable } from "@codeatlasdev/ui/table";</script>\n`,
		});
		expect(r.ids).not.toContain("optional-peer");
	});

	it("flags missing theme wiring: plugin, hook, handleError and the css import", () => {
		const r = run({
			"package.json": HEALTHY["package.json"],
			"vite.config.ts": "export default { plugins: [] };\n",
			"src/hooks.server.ts": "export const handle = (x) => x;\n",
			"src/app.html": HEALTHY["src/app.html"],
		});
		expect(r.ids).toContain("wiring-vite");
		expect(r.ids).toContain("wiring-hook");
		expect(r.ids).toContain("wiring-handle-error");
		expect(r.ids).toContain("wiring-css");
		expect(r.findings.find((f) => f.id === "wiring-vite")?.fix).toContain("init --write");
	});

	it("flags a viewport meta without viewport-fit=cover, with file:line", () => {
		const r = run({
			...HEALTHY,
			"src/app.html": `<html lang="en">\n<head>\n<meta name="viewport" content="width=device-width, initial-scale=1" />\n</head></html>`,
		});
		const f = r.findings.find((x) => x.id === "viewport-fit");
		expect(f?.file).toBe("src/app.html");
		expect(f?.line).toBe(3);
		expect(f?.fix).toContain("viewport-fit=cover");
	});

	it("flags app CSS that sets the root font size (rescales every rem token, #351)", () => {
		const r = run({
			...HEALTHY,
			"src/app.css": `body { margin: 0 }\nhtml {\n  font-size: 14px;\n}\n`,
		});
		const f = r.findings.find((x) => x.id === "root-font-size");
		expect(f?.file).toBe("src/app.css");
		expect(f?.line).toBe(3);
		expect(r.findings.find((x) => x.id === "root-font-size")?.level).toBe("warn");
	});

	it("leaves body font-size alone: only html and :root change the rem base", () => {
		const r = run({
			...HEALTHY,
			"src/app.css": `body { font-size: 14px }\n.card { font-size: 1rem }\n`,
		});
		expect(r.ids).not.toContain("root-font-size");
	});

	it("TODO(lib#n) is not read by `workarounds`; --fix writes the canonical marker", () => {
		const files = {
			...HEALTHY,
			"src/a.svelte": `<script>\n// TODO(lib#41): no dense table\n</script>\n<!-- TODO(lib#42): kanban -->\n`,
		};
		const r = run(files);
		const todo = r.findings.filter((f) => f.id === "marker-todo");
		expect(todo.map((f) => `${f.file}:${f.line}`)).toEqual(["src/a.svelte:2", "src/a.svelte:4"]);
		const fixed = run(files, { fix: true });
		const src = readFileSync(join(fixed.dir, "src/a.svelte"), "utf8");
		expect(src).toContain("// ca-ui-workaround(#41): no dense table");
		expect(src).toContain("<!-- ca-ui-workaround(#42): kanban -->");
		expect(src).not.toContain("TODO(lib#");
	});

	it("--fix does nothing to a finding that is not safe to fix", () => {
		const r = run({ ...HEALTHY, "src/app.css": `html { font-size: 14px }\n` }, { fix: true });
		expect(readFileSync(join(r.dir, "src/app.css"), "utf8")).toBe("html { font-size: 14px }\n");
		expect(r.findings.some((f) => f.id === "root-font-size")).toBe(true);
	});

	it("an app that is not SvelteKit or Astro is told so instead of a list of wiring errors", () => {
		const r = run({ "package.json": pkg({ react: "^18.0.0" }) });
		expect(r.ids).toEqual(["no-framework"]);
	});

	it("warns, without failing, when the lint guard for ca-* selectors is absent", () => {
		const r = run({
			...HEALTHY,
			"package.json": pkg({
				"@codeatlasdev/ui": "^4.6.0",
				svelte: "^5.40.0",
				"@sveltejs/kit": "^2.20.0",
			}),
			"src/app.css": `.ca-btn { height: 40px }\n`,
		});
		const f = r.findings.find((x) => x.id === "ca-selectors");
		expect(f?.level).toBe("warn");
		expect(f?.fix).toContain("codeatlas-ui check");
		expect(r.code).toBe(0);
	});

	it("flags a registerLocale key the catalog does not have (it would silently stay English)", () => {
		const r = run({
			...HEALTHY,
			"src/lib/i18n.ts": `import { registerLocale } from "@codeatlasdev/ui";\nregisterLocale("es", {\n\tcommon: { close: "Cerrar", closee: "x" },\n\tnopeGroup: { a: "b" },\n});\n`,
		});
		const f = r.findings.filter((x) => x.id === "locale-key");
		expect(f.map((x) => x.message)).toEqual([
			expect.stringContaining("common.closee"),
			expect.stringContaining("nopeGroup"),
		]);
		expect(f[0].file).toBe("src/lib/i18n.ts");
		expect(f[0].line).toBe(3);
		expect(f[0].fix).toContain("get_export");
	});

	it("a registerLocale with real keys has no locale finding", () => {
		const r = run({
			...HEALTHY,
			"src/lib/i18n.ts": `import { registerLocale } from "@codeatlasdev/ui";\nregisterLocale("es", { common: { close: "Cerrar", back: "Atras" } });\n`,
		});
		expect(r.ids).not.toContain("locale-key");
	});

	it("asks for the lint guard when none is wired, and stays quiet once it is", () => {
		expect(run(HEALTHY).ids).not.toContain("lint-guard");
		const bare = run({
			...HEALTHY,
			"package.json": pkg({
				"@codeatlasdev/ui": "^4.6.0",
				svelte: "^5.40.0",
				"@sveltejs/kit": "^2.20.0",
			}),
		});
		const f = bare.findings.find((x) => x.id === "lint-guard");
		expect(f?.level).toBe("warn");
		expect(f?.fix).toContain("codeatlas-ui check");
	});

	describe("a guard the app does not run itself (#2220)", () => {
		const BARE = JSON.parse(HEALTHY["package.json"]);
		const app = (scripts: object, name = "@acme/site") =>
			Object.fromEntries(
				Object.entries({
					...HEALTHY,
					"package.json": JSON.stringify({ ...BARE, name, scripts }),
					"src/app.css": ".ca-btn { height: 40px }\n",
				}).map(([p, c]) => [`apps/site/${p}`, c])
			);
		const ids = (root: object, files: Record<string, string>) => {
			const dir = project({ "package.json": JSON.stringify(root), ...files });
			return runDoctor(join(dir, "apps/site"), { log: () => {} }).findings.map((f) => f.id);
		};
		const BOTH = ["ca-selectors", "lint-guard"];

		it("the app's own `check` covers the lint rules and the selectors", () => {
			expect(ids({}, app({ "check:ui": "codeatlas-ui check" }))).toEqual([]);
			expect(ids({}, app({ "lint:ui": "bunx @codeatlasdev/ui lint src" }))).toEqual([
				"ca-selectors",
			]);
		});

		it.each([
			["a root script", { check: "cd apps/site && codeatlas-ui check" }, {}],
			[
				"a root script by package name",
				{ check: "bun --filter @acme/site x codeatlas-ui check" },
				{},
			],
			[
				"a file a root script runs",
				{ check: "bun scripts/check.ts" },
				{ "scripts/check.ts": 'run(["codeatlas-ui", "check"], { cwd: "apps/site" });' },
			],
			[
				"a file that visits every app",
				{ check: "node ./scripts/ui.mjs" },
				{ "scripts/ui.mjs": "for (const dir of apps) sh(`codeatlas-ui check`, dir);" },
			],
		])("sees %s", (_, scripts, files) => {
			expect(ids({ workspaces: ["apps/*"], scripts }, { ...app({}), ...files })).toEqual([]);
		});

		it("still warns when the root guards another app, or nothing", () => {
			const other = { "apps/admin/package.json": HEALTHY["package.json"], ...app({}) };
			const scripts = { check: "cd apps/admin && codeatlas-ui check" };
			expect(ids({ workspaces: ["apps/*"], scripts }, other)).toEqual(BOTH);
			expect(ids({ workspaces: ["apps/*"], scripts: { check: "tsc" } }, app({}))).toEqual(BOTH);
		});
	});

	it("the command line page documents exactly the finding ids doctor can emit", () => {
		const page = readFileSync(
			join(import.meta.dir, "../../../../site/src/content/docs/getting-started/command-line.mdx"),
			"utf8"
		);
		const documented = new Set(
			[
				...page
					.slice(page.indexOf("## Check an existing setup"))
					.matchAll(/`([a-z]+(?:-[a-z]+)+)`/g),
			].map((m) => m[1])
		);
		const source = [
			"doctor.ts",
			"doctor-imports.ts",
			"doctor-wiring.ts",
			"doctor-spa.ts",
			"doctor-guard.ts",
		]
			.map((f) => readFileSync(join(import.meta.dir, "../../src/cli", f), "utf8"))
			.join("\n");
		const emitted = new Set([...source.matchAll(/id: "([a-z-]+)"/g)].map((m) => m[1]));
		emitted.delete("no-framework");
		expect([...emitted].filter((id) => !documented.has(id))).toEqual([]);
		expect(
			[...documented].filter(
				(id) =>
					!emitted.has(id) && /^(peer|wiring|optional|marker|ca-|root|viewport|sheet)/.test(id)
			)
		).toEqual([]);
	});
});

describe("doctor: an Astro page with components and no stylesheet", () => {
	const global = 'import "@codeatlasdev/ui/styles/global.css";';
	const button = 'import { Button } from "@codeatlasdev/ui";';
	const astro = (files: Record<string, string>) =>
		run({
			"package.json": pkg({ "@codeatlasdev/ui": "^5.0.0", svelte: "^5.40.0", astro: "^5.0.0" }),
			...files,
		})
			.findings.filter((f) => f.id === "astro-global-css")
			.map((f) => f.file);
	const layout = `---\n${global}\n---\n<html><body><slot /></body></html>\n`;

	it("names the page, with the fix", () => {
		const found = astro({
			"src/layouts/Base.astro": layout,
			"src/pages/styled.astro": `---\nimport Base from "../layouts/Base.astro";\n${button}\n---\n<Base><Button>x</Button></Base>\n`,
			"src/pages/bare.astro": `---\n${button}\n---\n<Button>x</Button>\n`,
			"src/components/Cta.svelte": `<script>${button}</script>\n<Button>x</Button>\n`,
			"src/pages/island.astro": '---\nimport Cta from "@/components/Cta.svelte";\n---\n<Cta />\n',
			"src/pages/plain.astro": "<h1>No components</h1>\n",
		});
		expect(found.sort()).toEqual(["src/pages/bare.astro", "src/pages/island.astro"]);
	});

	it("follows the app's own CSS, and keeps quiet about a layout it cannot read", () => {
		expect(
			astro({
				"src/styles/app.css": '@import "@codeatlasdev/ui/styles/global.css";\n',
				"src/pages/index.astro": `---\nimport "../styles/app.css";\n${button}\n---\n<Button>x</Button>\n`,
				"src/pages/theirs.astro": `---\nimport Layout from "@acme/site/Layout.astro";\n${button}\n---\n<Layout><Button>x</Button></Layout>\n`,
			})
		).toEqual([]);
	});
});

// #2828: the next major reads an unset `look` as calm, so `doctor` says which theme relies on it.
describe("doctor: a theme with no look", () => {
	const theme = (body: string) => ({
		...HEALTHY,
		"src/lib/theme.ts": `import type { ThemeOptions } from "@codeatlasdev/ui/vite";\nexport const theme: ThemeOptions = ${body};\n`,
	});

	it("warns at the theme, naming the line to add, without failing", () => {
		const r = run(theme('{ defaultPreset: "amber" }'));
		expect(r.findings.filter((f) => f.id === "theme-look")).toMatchObject([
			{ level: "warn", file: "src/lib/theme.ts", line: 2 },
		]);
		expect(r.out).toContain('look: "calm"');
		expect(r.out).toContain('look: "brand"');
		expect(r.code).toBe(0);
	});

	it("warns for a plugin with no theme at all", () => {
		const bare = {
			...HEALTHY,
			"vite.config.ts": HEALTHY["vite.config.ts"].replace(
				"caThemePlugin(theme)",
				"caThemePlugin()"
			),
		};
		expect(run(bare).ids).toContain("theme-look");
	});

	it("is quiet when a look is set, or the theme is declared elsewhere", () => {
		expect(run(theme('{ look: "brand" }')).ids).not.toContain("theme-look");
		expect(run(theme("{ ...shared, look }")).ids).not.toContain("theme-look");
		expect(run(HEALTHY).ids).not.toContain("theme-look");
	});
});
