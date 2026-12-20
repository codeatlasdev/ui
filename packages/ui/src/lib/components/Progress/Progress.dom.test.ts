import { describe, expect, it } from "bun:test";
import { q } from "../../../../tests/_helpers/dom";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Progress from "./Progress.svelte";

// DOM layer (#1354; the browser half went with Playwright, #1769); the pixel heights of the sizes are checked by hand in a browser.
const indicator = (c: HTMLElement) => q<HTMLElement>(c, ".ca-progress__indicator");

describe("Progress", () => {
	it("exposes progressbar semantics with now/min/max", async () => {
		const screen = render(Progress, { value: 40, label: "Upload" });
		const bar = screen.getByRole("progressbar", { name: "Upload" });
		expect(bar.getAttribute("aria-valuenow")).toBe("40");
		expect(bar.getAttribute("aria-valuemin")).toBe("0");
		expect(bar.getAttribute("aria-valuemax")).toBe("100");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("defaults to value 0 / max 100", () => {
		const screen = render(Progress, { label: "x" });
		const bar = screen.getByRole("progressbar");
		expect(bar.getAttribute("aria-valuenow")).toBe("0");
		expect(bar.getAttribute("aria-valuemax")).toBe("100");
	});

	it("indicator width follows value/max", () => {
		const screen = render(Progress, { value: 25, max: 50, label: "x" });
		const bar = screen.getByRole("progressbar");
		expect(bar.getAttribute("aria-valuemax")).toBe("50");
		expect(bar.getAttribute("aria-valuenow")).toBe("25");
		expect(indicator(screen.container).style.width).toBe("50%");
	});

	it("clamps the visual width to 0-100% for out-of-range values", () => {
		const over = render(Progress, { value: 250, label: "x" });
		expect(indicator(over.container).style.width).toBe("100%");
		const under = render(Progress, { value: -10, label: "x" });
		expect(indicator(under.container).style.width).toBe("0%");
	});

	it("indeterminate omits aria-valuenow and sets no explicit width", async () => {
		const screen = render(Progress, { indeterminate: true, value: 60, label: "Loading" });
		const bar = screen.getByRole("progressbar", { name: "Loading" });
		expect(bar.hasAttribute("aria-valuenow")).toBe(false);
		const ind = indicator(screen.container);
		expect(ind.classList.contains("ca-progress__indicator--indeterminate")).toBe(true);
		expect(ind.style.width).toBe("");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("semantics and label are unchanged by size (#358)", async () => {
		const screen = render(Progress, { value: 40, size: "sm", label: "Weekly goal" });
		const bar = screen.getByRole("progressbar", { name: "Weekly goal" });
		expect(bar.getAttribute("aria-valuenow")).toBe("40");
		expect(bar.getAttribute("aria-valuemin")).toBe("0");
		expect(bar.getAttribute("aria-valuemax")).toBe("100");
		for (const size of ["sm", "md", "lg"] as const) {
			const sized = render(Progress, { value: 50, size, label: "x" });
			expect(await checkA11y(sized.container)).toHaveNoViolations();
		}
	});
});
