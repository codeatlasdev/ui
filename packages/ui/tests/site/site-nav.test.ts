import { describe, expect, it } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
	readShowcase,
	SHOWCASE_START,
	showcaseUrl,
} from "../../../../site/src/components/landing/showcase/protocol.ts";
import { libraryFacts } from "../../../../site/src/data/library-facts.ts";
import { FOOTER } from "../../../../site/src/lib/nav-footer.ts";
import { DESTINATIONS, SECTIONS } from "../../../../site/src/lib/nav.ts";

const SRC = join(import.meta.dir, "../../../../site/src");

/** The file that answers a same-site address. */
function pageOf(href: string): string | undefined {
	const path = href.replace(/^\/|\/$/g, "");
	const doc = path === "docs" ? "index" : path.replace(/^docs\//, "");
	return [
		`pages/${path}.astro`,
		`pages/${path}/index.astro`,
		`pages/${path}.ts`,
		...(path.startsWith("docs")
			? [`content/docs/${doc}.mdx`, `content/docs/${doc}/index.mdx`]
			: []),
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

describe("the app in the frame (#2311)", () => {
	it("starts from its address and ignores a value it does not know", () => {
		const s = { ...SHOWCASE_START, screen: "board", look: "terminal", scheme: "light" } as const;
		expect(readShowcase(new URL(showcaseUrl(s), "https://x.y").search)).toEqual(s);
		expect(readShowcase("?screen=../x&look=nope&preset=%3Cb%3E&scheme=dim")).toEqual(
			SHOWCASE_START
		);
	});
});
