import { describe, expect, it } from "bun:test";
import { demoTitle, docTitle, fullTitle } from "../../../../site/src/lib/page-title.ts";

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

	it("calls a docs page a component only when the library exports it", () => {
		expect(docTitle("Button", names)).toBe("Button: Svelte 5 component");
		expect(docTitle("Hover Card", names)).toBe("Hover Card: Svelte 5 component");
		expect(docTitle("Field, Fieldset, Label", names)).toBe(
			"Field, Fieldset, Label: Svelte 5 components"
		);
		expect(docTitle("Charts overview", names)).toBe("Charts overview");
		expect(docTitle("Button and other things", names)).toBe("Button and other things");
	});

	it("a demo names its component, not its number", () => {
		expect(demoTitle("LineChart", "Area with gradient fill")).toBe(
			"LineChart, Area with gradient fill: Svelte 5 example"
		);
	});
});
