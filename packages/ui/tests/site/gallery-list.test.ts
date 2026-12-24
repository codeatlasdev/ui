import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { freeTop } from "../../../../site/src/components/gallery/bar-spot.ts";
import { componentList } from "../../../../site/src/components/gallery/component-list.ts";
import { libraryFacts } from "../../../../site/src/data/library-facts.ts";
import { LISTED } from "../../../../site/src/lib/gallery-items.ts";

const ROOT = join(import.meta.dir, "../../../..");
const DOCS = join(ROOT, "site/src/content/docs");

const docs = readdirSync(DOCS, { recursive: true, encoding: "utf8" })
	.filter((f) => f.endsWith(".mdx"))
	.map((f) => {
		const text = readFileSync(join(DOCS, f), "utf8");
		const field = (key: string) =>
			(text.match(new RegExp(`^${key}:\\s*(.*)$`, "m"))?.[1] ?? "").replace(/^"|"$/g, "");
		const id = f
			.replaceAll("\\", "/")
			.replace(/\.mdx$/, "")
			.replace(/\/index$/, "");
		return { id, title: field("title"), group: field("group") };
	});

describe("the list of components /gallery/ starts with", () => {
	const groups = componentList(docs);
	const links = groups.flatMap((g) => g.items);

	it("has every docs page of a component once, and no guide, overview or deprecated page", () => {
		const hrefs = links.map((l) => l.href);
		expect(new Set(hrefs).size).toBe(hrefs.length);
		for (const id of [
			"inputs/button",
			"surfaces/accordion",
			"charts/line",
			"layout/master-detail",
			"map",
		])
			expect(hrefs).toContain(`/docs/${id}/`);
		expect(hrefs.filter((h) => h.includes("getting-started") || h === "/docs/inputs/")).toEqual([]);
		expect(links.filter((l) => l.title.includes("deprecated"))).toEqual([]);
	});

	it("reads from A to Z inside each group", () => {
		for (const g of groups) {
			const names = g.items.map((i) => i.title);
			expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "en")));
		}
	});
});

describe("the numbers of the library", () => {
	const facts = libraryFacts(ROOT);

	it("counts in the gallery the same whole screens and demos as everywhere else", () => {
		expect(LISTED.filter((i) => i.kind === "page").length).toBe(facts.pages);
		expect(LISTED.filter((i) => i.kind === "demo").length).toBe(facts.demos);
		expect(LISTED.filter((i) => i.id.startsWith("page-admin-")).map((i) => i.id)).toEqual([
			"page-admin-sign-in",
		]);
	});

	it("does not promise more components in a README than the library has", () => {
		for (const file of ["README.md", "packages/ui/README.md"]) {
			const said = readFileSync(join(ROOT, file), "utf8").match(/over (\d+) components/)?.[1];
			expect(facts.components, file).toBeGreaterThan(Number(said));
		}
	});
});

describe("where the template's button may sit", () => {
	const box = { left: 346, right: 390, height: 100 };
	const range = { preferred: 300, min: 4, max: 700 };
	const control = (top: number, bottom: number, left = 300) => ({ top, bottom, left, right: 390 });

	it("stays where it likes to be when no control is there", () => {
		expect(freeTop(box, range, [control(10, 50)])).toBe(300);
		expect(freeTop(box, range, [{ top: 300, bottom: 340, left: 0, right: 300 }])).toBe(300);
	});

	it("moves to the nearest room", () => {
		expect(freeTop(box, range, [control(340, 380)])).toBe(240);
	});

	it("gives up when controls leave no room", () => {
		const rows = Array.from({ length: 10 }, (_, i) => control(i * 80, i * 80 + 60));
		expect(freeTop(box, range, rows)).toBeNull();
	});
});
