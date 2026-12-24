import { describe, expect, it } from "bun:test";
import type { GalleryRecord } from "../../../../site/src/lib/gallery-card.ts";
import { listFrom, walk } from "../../../../site/src/lib/item-place.ts";

const origin = "https://ui.codeatlas.com.br";
const at = (path: string) => `${origin}${path}`;

describe("the list a demo goes back to", () => {
	it("is the list the person came from, with its filter", () => {
		expect(listFrom(at("/gallery/?q=chart&group=charts"), origin, "/gallery/?q=old")).toBe(
			"/gallery/?q=chart&group=charts"
		);
	});

	it("survives stepping from demo to demo", () => {
		expect(listFrom(at("/gallery/964/?w=fill"), origin, "/gallery/?q=cards")).toBe(
			"/gallery/?q=cards"
		);
	});

	it("is the whole list for a visit from anywhere else", () => {
		for (const referrer of ["", "https://example.com/gallery/?q=x", at("/docs/"), "not a url"])
			expect(listFrom(referrer, origin, "/gallery/?q=old"), referrer).toBe("/gallery/");
	});
});

const record = (id: string, group: string, route?: string): GalleryRecord => ({
	id,
	group,
	page: group,
	title: `Item ${id}`,
	summary: "",
	docs: "/docs/",
	beta: false,
	route,
	use: "",
	tags: [],
	components: [],
});
const records = [
	record("001", "inputs"),
	record("002", "charts"),
	record("003", "charts"),
	record("page-x", "charts", "/templates/x/"),
];
const order = ["001", "002", "003"];

describe("previous and next", () => {
	it("walk the demos of the filtered list, never a whole page", () => {
		expect(walk(order, records, "/gallery/?group=charts", "002")).toEqual(["002", "003"]);
	});

	it("walk every demo when the filter does not hold this one", () => {
		expect(walk(order, records, "/gallery/?group=charts", "001")).toEqual(order);
	});
});
