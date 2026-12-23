import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { findCards, toCard, toRecord } from "../../../../site/src/lib/gallery-card.ts";
import { ITEMS } from "../../../../site/src/lib/gallery-items.ts";
import type { IndexEntry } from "../../scripts/index-build.ts";

const SITE = join(import.meta.dir, "../../../../site");
const { entries } = JSON.parse(readFileSync(join(SITE, "public/api/v1/index.json"), "utf8")) as {
	entries: IndexEntry[];
};
const byId = new Map(entries.map((e) => [e.id, e]));
const records = ITEMS.map((item) => toRecord(item, byId.get(item.id)));
const all = { query: "", filters: {}, group: "all" };

// #2769: the page held 525 cards, the whole index and the catalog; Safari on an iPhone gave up on it.
describe("the cards of /gallery/ (#2769)", () => {
	it("fits the first cards in a few KB and the rest in one file", () => {
		expect(JSON.stringify(ITEMS.slice(0, 24).map(toCard)).length).toBeLessThan(12_000);
		expect(Bun.gzipSync(JSON.stringify(records)).length).toBeLessThan(120_000);
	});

	it("keeps the catalog out of the browser code", () => {
		const code = readFileSync(join(SITE, "src/lib/gallery-card.ts"), "utf8");
		expect(code).not.toMatch(/^import (?!type\b)[^;]*gallery-items/m);
		expect(code).not.toMatch(/^import [^;]*\.json/m);
	});

	it("finds a demo and a full page by their words", () => {
		const wide = findCards(records, { ...all, query: "full width" }).visible;
		expect(wide[0]?.title.toLowerCase()).toContain("full width");
		expect(wide.map((r) => r.id)).toContain("001");
		const pages = findCards(records, { ...all, query: "waitlist" }).visible.filter((r) => r.route);
		expect(pages.map((r) => r.id)).toContain("page-auth-waitlist-map");
	});

	it("counts every group under the filters and shows the chosen one", () => {
		const found = findCards(records, { ...all, group: "inputs" });
		expect(found.matching).toBe(ITEMS.length);
		expect(found.visible.length).toBe(found.groups.inputs);
		// A full page has no facets, so a facet leaves it out.
		expect(
			findCards(records, { ...all, filters: { kind: ["motion"] } }).groups.pages
		).toBeUndefined();
	});
});
