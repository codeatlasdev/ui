import { describe, expect, it } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { templatePage } from "../../../../site/src/data/template-pages.ts";
import { demoName, ITEMS } from "../../../../site/src/lib/gallery-items.ts";
import {
	byFolder,
	collectSources,
	installLine,
	templateSources,
} from "../../../../site/src/lib/template-source.ts";

const SRC = join(import.meta.dir, "../../../../site/src");
const pages = ITEMS.filter((i) => i.kind === "page");
const files: Record<string, string> = {};
for (const path of new Bun.Glob("templates/**/*.{svelte,ts,css}").scanSync(SRC))
	files[path.replaceAll("\\", "/")] = readFileSync(join(SRC, path), "utf8");

const sources = (route: string) =>
	templateSources(route, readFileSync(join(SRC, "pages", route, "index.astro"), "utf8"), files);

describe("the code of a template (#2802)", () => {
	it("follows relative imports, and skips what it is told to without following it", () => {
		const fake = {
			"templates/a/A.svelte": `import B from "../b/B.svelte";\nimport { x } from "./x";\nimport Skip from "./Skip.svelte";`,
			"templates/b/B.svelte": `import { Button } from "@codeatlasdev/ui";`,
			"templates/a/x.ts": `export { y } from './y.svelte';`,
			"templates/a/y.svelte.ts": "",
			"templates/a/Skip.svelte": `import "./never";`,
		};
		const got = collectSources(["templates/a/A.svelte"], { ...fake, "templates/a/y.svelte": "" }, [
			"templates/a/Skip.svelte",
		]);
		expect(got.files.map((f) => f.path).sort()).toEqual([
			"templates/a/A.svelte",
			"templates/a/x.ts",
			"templates/a/y.svelte",
			"templates/b/B.svelte",
		]);
		expect(got.skipped).toEqual(["templates/a/Skip.svelte"]);
		expect(() => collectSources(["templates/a/none"], fake)).toThrow("templates/a/none");
	});

	it("lists every file once under its folder, the folder of the first file first", () => {
		const paths = [
			"templates/a/A.svelte",
			"templates/_shared/S.svelte",
			"templates/a/x.ts",
			"templates/_shared/deep/D.svelte",
		];
		expect(byFolder(paths.map((path) => ({ path, code: "" })))).toEqual([
			{
				folder: "a",
				files: [
					{ name: "A.svelte", index: 0 },
					{ name: "x.ts", index: 2 },
				],
			},
			{ folder: "_shared", files: [{ name: "S.svelte", index: 1 }] },
			{ folder: "_shared/deep", files: [{ name: "D.svelte", index: 3 }] },
		]);
	});

	it("installs each package once, with the peer a subpath needs, and never svelte", () => {
		const code = `import { a } from "@codeatlasdev/ui";\nimport { b } from "@codeatlasdev/ui/charts";\nimport { c } from "@lucide/svelte";\nimport { d } from "svelte";\nimport e from "./e";`;
		expect(installLine([{ path: "x", code }])).toBe(
			"bun add @codeatlasdev/ui echarts @lucide/svelte"
		);
	});

	it("does not read a sentence on the screen as a package", () => {
		const code = `import {\n\ta,\n} from "@codeatlasdev/ui";\nconst since = m < 1 ? "from " + "just now" : 'sent from "just now"';`;
		expect(installLine([{ path: "x", code }])).toBe("bun add @codeatlasdev/ui");
	});

	it("gives every template screen a landing page, and every one of them its code", () => {
		const routes = [...new Bun.Glob("templates/**/index.astro").scanSync(join(SRC, "pages"))]
			.map((p) => `/${p.replaceAll("\\", "/").replace(/index\.astro$/, "")}`)
			// The index of templates, and the address that redirects to the admin dashboard.
			.filter((r) => r !== "/templates/" && r !== "/templates/admin/");
		expect(routes.filter((r) => !pages.some((p) => p.route === r))).toEqual([]);
		for (const { route } of pages) {
			const got = sources(route as string);
			expect(got.files.length).toBeGreaterThan(0);
			// Nothing a reader pastes may point into this site.
			expect(got.files.filter((f) => /["']~\//.test(f.code)).map((f) => f.path)).toEqual([]);
			for (const path of got.skipped) expect(existsSync(join(SRC, path))).toBe(true);
		}
	});

	it("shows no file that imports one the reader does not get", () => {
		const broken = pages.flatMap(({ route }) => {
			const got = sources(route as string);
			return got.files.flatMap((file) =>
				[...file.code.matchAll(/from\s+["'](\.[^"']+)["']/g)]
					.map((m) => new URL(m[1], `file:///${file.path}`).pathname.slice(1))
					.filter((to) => got.skipped.some((left) => left === to || left === `${to}.ts`))
					.map((to) => `${route} ${file.path} -> ${to}`)
			);
		});
		expect(broken).toEqual([]);
	});

	it("shows the screen of a back-office route, not the nine of them", () => {
		const paths = sources("/templates/app/users/").files.map((f) => f.path);
		expect(paths).toContain("templates/_shared/UsersScreen.svelte");
		expect(paths).not.toContain("templates/_shared/ReportsScreen.svelte");
	});

	it("titles and describes each landing page once", () => {
		const words = pages.map((p) => templatePage(p.id.replace(/^page-/, "")));
		expect(new Set(words.map((w) => w.title)).size).toBe(pages.length);
		expect(new Set(words.map((w) => w.intro)).size).toBe(pages.length);
	});

	it("has an introduction a search result shows whole, and that its live page does not repeat", () => {
		const wrong = pages.flatMap((item) => {
			const { intro } = templatePage(item.id.replace(/^page-/, ""));
			const live = readFileSync(join(SRC, "pages", item.route ?? "", "index.astro"), "utf8");
			return intro.length < 50 || intro.length > 160 || live.includes(intro) ? [item.id] : [];
		});
		expect(wrong).toEqual([]);
	});
});

describe("the name of a numbered demo (#2802)", () => {
	it("says the component first and keeps names that carry capitals", () => {
		expect(demoName("button", "States", ["Button"])).toBe("Button: states");
		expect(demoName("data-table", "Simple mode", ["DataTable"])).toBe("DataTable: simple mode");
		expect(demoName("button", "Button group", ["Button"])).toBe("Button group");
		expect(demoName("app-bar", "SSR ready", [])).toBe("App bar: SSR ready");
	});
});
