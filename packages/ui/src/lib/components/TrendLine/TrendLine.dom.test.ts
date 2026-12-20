import { describe, expect, it } from "bun:test";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import TrendLine from "./TrendLine.svelte";

describe("TrendLine (#1889)", () => {
	it("is one SVG image named by its range and last value", async () => {
		const { container } = render(TrendLine, { data: [3, 9, null, 4, 7], label: "Revenue" });
		const img = container.querySelector("svg[role='img']");
		expect(img?.getAttribute("aria-label")).toBe("Revenue: from 3 to 9, last 7");
		expect(container.querySelectorAll("path.ca-trend-line__line")).toHaveLength(1);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("fewer values than minPoints is 'no data yet', zeros are values", async () => {
		const empty = render(TrendLine, { data: [null, 4, null], emptyLabel: "After the first sale" });
		expect(empty.container.querySelector("[role='img']")?.getAttribute("aria-label")).toBe(
			"After the first sale"
		);
		expect(empty.container.querySelector(".ca-trend-line__line")).toBeNull();
		expect(await checkA11y(empty.container)).toHaveNoViolations();
		const zeros = render(TrendLine, { data: [0, 0, 0, 0] });
		expect(zeros.container.querySelector(".ca-trend-line__line")).not.toBeNull();
	});
});
