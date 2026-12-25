import { describe, expect, it } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { homeExamples, homeProducts } from "../../../../site/src/data/home.ts";
import { libraryFacts } from "../../../../site/src/data/library-facts.ts";
import { FOOTER } from "../../../../site/src/lib/nav-footer.ts";
import { DESTINATIONS, SECTIONS } from "../../../../site/src/lib/nav.ts";

const SRC = join(import.meta.dir, "../../../../site/src");

/** The file that answers a same-site address. */
function pageOf(href: string): string | undefined {
	const path = href.replace(/^\/|\/$/g, "");
	const doc = path === "docs" ? "index" : path.replace(/^docs\//, "");
	const release = /^(?:changelog\/(.+)|llms\/changelog\/(.+)\.txt)$/.exec(path);
	return [
		`pages/${path}.astro`,
		`pages/${path}/index.astro`,
		`pages/${path}.ts`,
		...(path.startsWith("docs")
			? [`content/docs/${doc}.mdx`, `content/docs/${doc}/index.mdx`]
			: []),
		...(release ? [`content/changelog/${release[1] ?? release[2]}.mdx`] : []),
	].find((f) => existsSync(join(SRC, f)));
}

describe("site navigation (#2311)", () => {
	it("names what a visitor looks for, starting with how to start", () => {
		expect(SECTIONS.map((s) => s.label)).toEqual([
			"Get started",
			"Components",
			"Templates",
			"Themes",
			"Use with AI",
			"Docs",
		]);
	});

	it("every destination and footer link has a page", () => {
		const links = [...DESTINATIONS, ...FOOTER.flatMap((g) => g.links)].map((l) => l.href);
		for (const href of links.filter((h) => h.startsWith("/") && !h.startsWith("/api/")))
			expect(pageOf(href), href).toBeDefined();
	});

	it("every product of the home page opens, and an address that went away leads to a page", () => {
		const theme = { presets: [{ id: "x", label: "X", color: "#000000" as const }] };
		const themes = new Proxy({}, { get: () => theme });
		for (const { route } of [...homeProducts(themes), ...homeExamples(themes)])
			expect(pageOf(route), route).toBeDefined();
		const rules = readFileSync(join(SRC, "../public/_redirects"), "utf8")
			.split("\n")
			.filter((line) => line && !line.startsWith("#"));
		expect(rules.length).toBeGreaterThan(0);
		for (const [from, to] of rules.map((line) => line.split(" "))) {
			expect(pageOf(from), from).toBeUndefined();
			expect(pageOf((to ?? "").split("#")[0] ?? ""), to).toBeDefined();
		}
		// What a person types after reading the menu, and the path the docs would have.
		const from = new Set(rules.map((line) => line.split(" ")[0]));
		for (const path of ["/components/", "/themes/", "/docs/installation/"])
			expect(from, path).toContain(path);
	});

	it("the private word for the site is not in the header, the footer or the home page", () => {
		for (const f of [
			"components/site/SiteBrand.svelte",
			"components/site/site-header.ts",
			"components/site/SiteFooter.astro",
			"pages/index.astro",
			"pages/gallery/index.astro",
		])
			expect(readFileSync(join(SRC, f), "utf8"), f).not.toMatch(/sketchbook/i);
	});
});

describe("the numbers on the home page (#2311)", () => {
	it("counts whole pages apart from component demos", () => {
		const f = libraryFacts(join(SRC, "../.."));
		expect(f.pages).toBeGreaterThan(10);
		expect(f.pages).toBeLessThan(f.demos / 5);
		expect(f.components).toBeGreaterThan(300);
	});
});
