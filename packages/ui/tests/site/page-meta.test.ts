import { describe, expect, it } from "bun:test";
import { deadLinks, pageProblems } from "../../../../site/scripts/page-check.ts";
import { leadsNowhere } from "../../../../site/src/lib/demo-links.ts";
import { breadcrumbs, clip, metaDescription, robots } from "../../../../site/src/lib/page-meta.ts";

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
		expect(trail("/docs/inputs/select/", "Svelte select component")).toEqual([
			"CodeAtlas UI /",
			"Docs /docs/",
			"Inputs /docs/inputs/",
			"Select /docs/inputs/select/",
		]);
		expect(trail("/gallery/", "Components")).toEqual(["CodeAtlas UI /", "Components /gallery/"]);
	});

	it("reports a first paint that waits for something the page does not have", () => {
		const page = (body: string) => ({
			path: "/a/",
			html: `<head><title>A page</title><meta name="description" content="A description that says enough to choose this page over another."><script type="application/ld+json">{}</script><link rel="expect" href="#page-title" blocking="render"></head>${body}`,
		});
		expect(pageProblems([page('<h1 id="page-title">A page</h1>')])).toEqual([]);
		expect(pageProblems([page("<h1>A page</h1>")])).toHaveLength(1);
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

	it("keeps numbered demos and the admin's copies out of the index, and follows their links (#2800)", () => {
		for (const path of ["/gallery/001/", "/gallery/page-admin-dashboard/"])
			expect(robots(path, false), path).toBe("noindex, follow");
		for (const path of [
			"/gallery/",
			"/gallery/page-admin-sign-in/",
			"/gallery/page-app-dashboard/",
		])
			expect(robots(path, false), path).toStartWith("index,follow");
		expect(robots("/gallery/001/", true)).toBe("noindex,nofollow");
	});

	it("reports a link that leads to no page, and not one a demo holds (#2800)", () => {
		const exists = (path: string) => ["/docs/", "/a.svg"].includes(path);
		const html = `<head><script>"<a href='/in-a-script/'>"</script></head>
			<a href="/docs/">docs</a><a href="/gone/">gone</a><a href="https://svelte.dev/x">out</a>
			<div class="demo__preview"><div><img src="/a.svg"></div><br/>
				<a href="/app/dashboard">held</a><a href="/docs/surfaces/">under the docs</a></div>
			<div class="preview-bar"><a href="/forgot-password">not a demo</a></div>`;
		expect(deadLinks([{ path: "/docs/", html }], exists).map((l) => l.split(" ")[4])).toEqual([
			"/gone/,",
			"/docs/surfaces/,",
			"/forgot-password,",
		]);
	});

	it("reports a link to a place the page does not have", () => {
		const html =
			'<a href="#props">Props</a><a href="#">Top</a><a href="#gone">Gone</a><h2 id="props">Props</h2>';
		expect(deadLinks([{ path: "/docs/", html }], () => true)).toEqual([
			"/docs/: a link to #gone, which nothing on the page has as its id",
		]);
	});
});
