import { describe, expect, it } from "bun:test";
import { importsOf, preloaded } from "../../../../site/scripts/island-preload.ts";

const files: Record<string, string> = {
	"/_astro/shell.js":
		'import{a}from"./a.js";import"./b.js";const late=()=>import("./late.js"),raw="import x from \'./Demo.svelte\';";',
	"/_astro/a.js": 'import{c as d}from"./c.js";export{d};',
	"/_astro/b.js": '/* empty css */import"./d.js";',
	"/_astro/d.js":
		'const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["_astro/late.js"])))=>i.map(i=>d[i]);\nimport"./e.js";',
	"/_astro/e.js": "",
	"/_astro/c.js": 'export*from"./b.js";',
	"/_astro/client.js": 'import{a}from"./a.js";',
};
const read = (path: string) => files[path];
const island = (when: string, name = "shell") =>
	`<astro-island component-url="/_astro/${name}.js" renderer-url="/_astro/client.js" client="${when}"></astro-island>`;
const links = (html: string) =>
	[...html.matchAll(/modulepreload" href="([^"]+)"/g)].map((m) => m[1]);

describe("the scripts of the islands, named in the head", () => {
	it("reads static imports only: a part that loads on demand stays on demand", () => {
		expect(importsOf("/_astro/shell.js", files["/_astro/shell.js"])).toEqual([
			"/_astro/a.js",
			"/_astro/b.js",
		]);
	});

	it("names each file once, whatever its depth, for the islands that start with the page", () => {
		const page = `<head></head><body>${island("load")}${island("load")}</body>`;
		expect(links(preloaded(page, read)).sort()).toEqual(
			["a", "b", "c", "client", "d", "e", "shell"].map((n) => `/_astro/${n}.js`)
		);
	});

	it("leaves a page whose islands wait to be seen", () => {
		const page = `<head></head><body>${island("visible")}</body>`;
		expect(preloaded(page, read)).toBe(page);
	});
});
