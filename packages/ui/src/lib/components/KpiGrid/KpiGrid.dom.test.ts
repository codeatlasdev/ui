import { describe, expect, it } from "bun:test";
import { q } from "../../../../tests/_helpers/dom";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import KpiGrid from "./KpiGrid.svelte";

// #2537: column count by the app; layout itself is checked by hand in a browser.
const grid = (c: HTMLElement) => q<HTMLElement>(c, ".ca-kpi-grid__grid");

describe("KpiGrid columns", () => {
	it("counts columns by the number of tiles unless told otherwise", () => {
		const { container } = render(KpiGrid, {});
		expect(grid(container).hasAttribute("data-auto")).toBe(true);
	});

	it("`min` fills columns of at least that width", () => {
		const { container } = render(KpiGrid, { min: "11.5rem" });
		expect(grid(container).hasAttribute("data-auto")).toBe(false);
		expect(grid(container).hasAttribute("data-min")).toBe(true);
		const root = q<HTMLElement>(container, ".ca-kpi-grid");
		expect(root.style.getPropertyValue("--ca-kpi-grid-min")).toBe("11.5rem");
	});

	it("`columns` takes the same values as Grid", () => {
		const { container } = render(KpiGrid, { columns: { base: 2, lg: 6 } });
		expect(grid(container).getAttribute("data-columns")).toBe("2");
		expect(grid(container).getAttribute("data-lg-columns")).toBe("6");
		expect(grid(container).hasAttribute("data-auto")).toBe(false);
	});
});

describe("KpiGrid style (#2631)", () => {
	it.each(["cards", "strip"] as const)("keeps the app's style on the %s root", (variant) => {
		const { container } = render(KpiGrid, { variant, style: "margin-top: 8px", min: "12rem" });
		const root = q<HTMLElement>(container, ".ca-kpi-grid");
		expect(root.style.marginTop).toBe("8px");
		expect(root.style.getPropertyValue("--ca-kpi-grid-min")).toBe("12rem");
	});
});
