import { describe, expect, it, spyOn } from "bun:test";
import { createRawSnippet } from "svelte";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import KpiCard from "./KpiCard.svelte";

// #2528: a chart passed as children rendered nothing and said nothing.
describe("KpiCard children (#2528)", () => {
	it("warns once, naming the chart snippet", () => {
		const warn = spyOn(console, "warn").mockImplementation(() => {});
		const children = createRawSnippet(() => ({ render: () => "<svg></svg>" }));
		for (const title of ["Sales", "Costs"])
			render(KpiCard, { title, value: 1, hint: "", children } as never);
		const said = warn.mock.calls.map(String).filter((m) => m.includes("children"));
		warn.mockRestore();
		expect(said).toHaveLength(1);
		expect(said[0]).toContain("chart");
	});
});
