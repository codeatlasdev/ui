/**
 * Heading ids of a docs page are unique (#548): the markdown body, `<Demo>` and `<Props>` share one
 * registry. `site/tests/dist-html.spec.ts` proves it on the built pages; this proves the rules.
 */
import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import {
	demoTitles,
	headingId,
	propsTitle,
	slugOf,
	startPage,
	tocOf,
} from "../../../../site/src/lib/heading-ids.ts";

describe("heading ids", () => {
	it("numbers the repeated <Props> titles of one page", () => {
		startPage("/a/", [], "");
		expect([1, 2, 3].map(() => headingId("/a/", "Props"))).toEqual(["props", "props-1", "props-2"]);
	});

	it("gives a body heading precedence and numbers the component twin", () => {
		startPage("/b/", ["props"], "");
		expect(headingId("/b/", "Props")).toBe("props-1");
	});

	it("numbers a repeated demo title and keeps the first on the catalog slug", () => {
		startPage("/c/", [], '<Demo title="Autoplay" src={x}>');
		expect(headingId("/c/", "Autoplay", true)).toBe("autoplay");
		expect(headingId("/c/", "Autoplay")).toBe("autoplay-1");
	});

	it("reserves a demo slug so a <Props> title cannot take it", () => {
		startPage("/d/", [], '<Demo title="Props" src={x}>');
		expect(headingId("/d/", "Props")).toBe("props-1");
		expect(headingId("/d/", "Props", true)).toBe("props");
	});

	it("is independent per page", () => {
		startPage("/e/", [], "");
		startPage("/f/", [], "");
		expect(headingId("/e/", "Props")).toBe("props");
		expect(headingId("/f/", "Props")).toBe("props");
	});

	it("slugs like the catalog", () => {
		expect(slugOf("Dense, pinned and grouped")).toBe("dense-pinned-and-grouped");
		expect(demoTitles('<Demo title="A b" x /><Demo\n title="C">')).toEqual(["A b", "C"]);
	});
});

describe("docs sources", () => {
	it("never title a body heading like a <Demo> of the same page", () => {
		const walk = (d: string): string[] =>
			readdirSync(d).flatMap((f) => {
				const p = join(d, f);
				return statSync(p).isDirectory() ? walk(p) : p.endsWith(".mdx") ? [p] : [];
			});
		const root = join(import.meta.dir, "../../../../site/src/content/docs");
		const clashes: string[] = [];
		for (const f of walk(root)) {
			const src = readFileSync(f, "utf8").replace(/^[ \t]*```[\s\S]*?^[ \t]*```/gm, "");
			const demos = new Set(demoTitles(src).map(slugOf));
			for (const m of src.matchAll(/^#{2,4}\s+(.+)$/gm))
				if (demos.has(slugOf(m[1].replace(/[`*]/g, ""))))
					clashes.push(`${f.slice(root.length)}: ${m[1]}`);
		}
		expect(clashes).toEqual([]);
	});
});

describe("the index of a page (#2775)", () => {
	const body = [
		'<Demo title="A bar `chart`" src={A}><A /></Demo>',
		"## Usage",
		'```svelte\n<Demo title="Not on the page" />\n```',
		"### Colours",
		"#### Too deep",
		'<Demo\n\ttitle="Usage"\n\tstage\n>',
		'<Props for="BarChart" rows={[]} />',
		'<Props for="Legend" title="Legend props" rows={[]} />',
		"<Props rows={[]} />",
	].join("\n\n");
	const headings = [
		{ slug: "usage-1", text: "Usage", depth: 2 },
		{ slug: "colours", text: "Colours", depth: 3 },
		{ slug: "too-deep", text: "Too deep", depth: 4 },
	];

	it("lists demos and props tables with the headings, in the order of the page", () => {
		expect(tocOf(headings, body).map((h) => `${h.depth} ${h.text} #${h.id}`)).toEqual([
			"2 A bar chart #a-bar-chart",
			"2 Usage #usage-1",
			"3 Colours #colours",
			"2 Usage #usage",
			"2 BarChart props #props",
			"2 Legend props #legend-props",
			"2 Props #props-1",
		]);
	});

	it("names a props table after its component, and never by a list of them", () => {
		expect(propsTitle(undefined, "MapStage")).toBe("MapStage props");
		expect(propsTitle(undefined, "Tabs, TabsList")).toBe("Tabs and TabsList props");
		expect(propsTitle(undefined, "Tabs, TabsList, TabsTrigger")).toBe("Props");
		expect(propsTitle("Options", "useUrlState")).toBe("Options");
	});

	it("gives the ids the page will have", () => {
		const toc = tocOf(headings, body);
		startPage(
			"/p/",
			headings.map((h) => h.slug),
			body
		);
		const demos = ["A bar `chart`", "Usage"].map((title) => headingId("/p/", title, true));
		const props = ["Props", "Legend props", "Props"].map((title) => headingId("/p/", title));
		const own = new Set(headings.map((h) => h.slug));
		expect(toc.map((h) => h.id).filter((id) => !own.has(id))).toEqual([...demos, ...props]);
	});
});
