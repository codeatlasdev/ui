import { describe, expect, it } from "bun:test";
import { recordCharts } from "../../../tests/_helpers/dom-layer/charts.ts";
import { checkA11y, render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import Sparkline from "./Sparkline.svelte";

const charts = recordCharts();

describe("a sparkline", () => {
	it("draws over its whole box: no room is kept for the labels of its hidden axes", async () => {
		for (const variant of ["line", "bar"] as const) {
			render(Sparkline, { data: [42, 38, 55, 61], variant });
			const option = await charts.last();
			expect(option.grid).toEqual({ top: 4, right: 2, bottom: 4, left: 2, containLabel: false });
		}
	});

	// #2861: the only series has no name, so the hidden table of a named sparkline had an empty column header.
	it("reads as a table whose every column has a name", async () => {
		const { container } = render(Sparkline, { data: [42, 38, 55, 61], label: "Weekly sessions" });
		await charts.last();
		const heads = [...container.querySelectorAll("thead th")].map((th) => th.textContent);
		expect(heads).toEqual(["Weekly sessions", "Value"]);
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});
