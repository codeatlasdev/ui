import { describe, expect, it } from "bun:test";
import { buildNav, type DocMeta } from "../../../../site/src/lib/nav.ts";

const doc = (slug: string, title: string, group: DocMeta["group"], order?: number): DocMeta => ({
	slug,
	title,
	group,
	order,
	description: "",
});

describe("docs sidebar order (#2801)", () => {
	const { groups } = buildNav([
		doc("display/badge", "Badge", "Display", 3),
		doc("display", "Display overview", "Display", 0),
		doc("display/table", "Table", "Display", 1),
		doc("display/alert", "Alert", "Display"),
		doc("getting-started/installation", "Installation", "Getting started", 1),
		doc("index", "Introduction", "Getting started", 0),
	]);
	const titles = (label: string) =>
		groups.find((g) => g.label === label)?.items.map((i) => i.title);

	it("is alphabetical for components, after the overview", () => {
		expect(titles("Display")).toEqual(["Display overview", "Alert", "Badge", "Table"]);
	});

	it("follows the journey for guides", () => {
		expect(titles("Getting started")).toEqual(["Introduction", "Installation"]);
	});
});
