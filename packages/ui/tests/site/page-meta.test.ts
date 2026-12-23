import { describe, expect, it } from "bun:test";
import { pageProblems } from "../../../../site/scripts/page-check.ts";
import { leadsNowhere } from "../../../../site/src/lib/demo-links.ts";
import { breadcrumbs, clip, metaDescription } from "../../../../site/src/lib/page-meta.ts";

describe("what a search result shows of a page (#2783)", () => {
	it("keeps whole sentences, and cuts a long first one at a word", () => {
		const long = "One sentence that says what the page is for and a bit more. ".repeat(4).trim();
		expect(metaDescription(long)).toBe(
			"One sentence that says what the page is for and a bit more. One sentence that says what the page is for and a bit more."
		);
		const one = `${"word ".repeat(40)}end.`;
		expect(metaDescription(one).length).toBeLessThanOrEqual(160);
		expect(metaDescription(one)).toEndWith("word…");
		expect(metaDescription("Short.")).toBe("Short.");
		expect(clip("Tables, rows, cells", 13)).toBe("Tables, rows…");
	});

	it("names the trail of a page: home, its section, the page", () => {
		const trail = (path: string, title: string) =>
			(
				breadcrumbs(path, title)["@graph"][0].itemListElement as { name: string; item: string }[]
			).map((i) => `${i.name} ${new URL(i.item).pathname}`);
		expect(trail("/docs/inputs/select/", "Select: Svelte 5 component")).toEqual([
			"CodeAtlas UI /",
			"Docs /docs/",
			"Select /docs/inputs/select/",
		]);
		expect(trail("/gallery/", "Components")).toEqual(["CodeAtlas UI /", "Components /gallery/"]);
	});

	it("reports each thing a result would cut, repeat or miss", () => {
		const page = (path: string, title: string, description: string, extra = "") => ({
			path,
			html: `<head><title>${title}</title><meta name="description" content="${description}">${extra}</head>`,
		});
		const ld = '<script type="application/ld+json">{}</script>';
		const good = "A description that says enough to choose this page over another.";
		expect(pageProblems([page("/a/", "A page", good, ld)])).toEqual([]);
		const bad = pageProblems([
			page("/a/", "A page", good, ld),
			page("/b/", "A page", "Short.", ld),
			page("/c/", "x".repeat(66), `${good}x`),
			page("/d/", "", "", '<meta name="robots" content="noindex,nofollow">'),
		]);
		expect(
			bad.map((line) =>
				line
					.split(":")
					.slice(0, 2)
					.join(":")
					.replace(/ of \d+.*/, "")
			)
		).toEqual([
			"/b/: description",
			"/b/: the same title as /a/",
			"/c/: title",
			"/c/: no structured data",
		]);
	});

	it("holds only the links of a demo that lead to no page of the site", () => {
		const from = "https://ui.codeatlas.com.br/docs/navigation/breadcrumb/";
		for (const href of ["/settings/account", "/projects/revenue"])
			expect(leadsNowhere(href, from), href).toBe(true);
		for (const href of ["/docs/inputs/select/", "/", "#top", "https://svelte.dev/", from])
			expect(leadsNowhere(href, from), href).toBe(false);
	});
});
