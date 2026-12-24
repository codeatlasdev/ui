import { describe, expect, it } from "bun:test";
import { join } from "node:path";
import { demoTitle, docTitle, fullTitle } from "../../../../site/src/lib/page-title.ts";
import { DIST, built } from "../_helpers/dist.ts";

const names = new Set(["Button", "HoverCard", "Field", "Fieldset", "Label", "LineChart"]);

describe("page titles for a stranger (#2312)", () => {
	it("every title says Svelte 5 once, whatever the page passed", () => {
		expect(fullTitle("Introduction")).toBe("Introduction · CodeAtlas UI for Svelte 5");
		expect(fullTitle("Button: Svelte 5 component")).toBe(
			"Button: Svelte 5 component · CodeAtlas UI"
		);
	});

	it("a long title gives up the site's name before its own words", () => {
		const long = "Charts with a shared legend and a brush";
		expect(fullTitle(long)).toBe(`${long} · CodeAtlas UI`);
		expect(fullTitle(`${long} over a year of data`)).toBe(`${long} over a year of data`);
		const demo = "SortableList and EditableRow, Pipeline stages editor of a team";
		expect(fullTitle(`${demo}: Svelte 5 example`)).toBe(demo);
		expect(fullTitle(`${demo} with roles`).length).toBeLessThanOrEqual(65);
	});

	it("a title that already names the product is left alone", () => {
		expect(fullTitle("CodeAtlas UI: Svelte 5 UI library")).toBe(
			"CodeAtlas UI: Svelte 5 UI library"
		);
	});

	it("titles a component's page with the words of a search, and leaves a guide alone (#2800)", () => {
		expect(docTitle("Button", names)).toBe("Svelte button component");
		expect(docTitle("Hover Card", names)).toBe("Svelte hover card (HoverCard)");
		expect(docTitle("Field, Fieldset, Label", names)).toBe(
			"Svelte field, fieldset, label components"
		);
		expect(docTitle("Date picker", new Set(["DatePicker"]))).toBe(
			"Svelte date picker, range and time"
		);
		expect(docTitle("Button and other things", names)).toBe("Button and other things");
		expect(fullTitle("Svelte button component")).toBe("Svelte button component · CodeAtlas UI");
	});

	it.skipIf(!built("components.json"))(
		"gives every docs page its own title, a component's under 60 characters",
		async () => {
			const docs = new URL("../../../../site/src/content/docs/", import.meta.url).pathname;
			const manifest = await Bun.file(join(DIST, "components.json")).json();
			const all = new Set<string>(manifest.components.map((c: { name: string }) => c.name));
			const titles = new Map<string, string>();
			for (const file of new Bun.Glob("**/*.mdx").scanSync(docs)) {
				const front = (await Bun.file(docs + file).text()).split(/^---$/m)[1] ?? "";
				const title = fullTitle(docTitle((Bun.YAML.parse(front) as { title: string }).title, all));
				expect(titles.get(title), `${file} has the title of another page`).toBeUndefined();
				titles.set(title, file);
				if (title.startsWith("Svelte ")) expect(title.length, title).toBeLessThan(60);
			}
		}
	);

	it("a demo names its component, not its number", () => {
		expect(demoTitle("LineChart", "Area with gradient fill")).toBe(
			"LineChart, Area with gradient fill: Svelte 5 example"
		);
	});
});
