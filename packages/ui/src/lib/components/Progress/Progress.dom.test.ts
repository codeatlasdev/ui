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

	it("the fill follows value/max", () => {
		const screen = render(Progress, { value: 25, max: 50, label: "x" });
		const bar = screen.getByRole("progressbar");
		expect(bar.getAttribute("aria-valuemax")).toBe("50");
		expect(bar.getAttribute("aria-valuenow")).toBe("25");
		expect(indicator(screen.container).style.getPropertyValue("--ca-x-progress")).toBe("50%");
	});

	it("clamps the fill to 0-100% for out-of-range values", () => {
		const over = render(Progress, { value: 250, label: "x" });
		expect(indicator(over.container).style.getPropertyValue("--ca-x-progress")).toBe("100%");
		const under = render(Progress, { value: -10, label: "x" });
		expect(indicator(under.container).style.getPropertyValue("--ca-x-progress")).toBe("0%");
	});

	it("indeterminate omits aria-valuenow and sets no explicit width", async () => {
		const screen = render(Progress, { indeterminate: true, value: 60, label: "Loading" });
		const bar = screen.getByRole("progressbar", { name: "Loading" });
		expect(bar.hasAttribute("aria-valuenow")).toBe(false);
		const ind = indicator(screen.container);
		expect(ind.classList.contains("ca-progress__indicator--indeterminate")).toBe(true);
		expect(ind.getAttribute("style")).toBeNull();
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

// #2387: a value against a goal.
describe("Progress marker and meter", () => {
	it("draws the tick at marker/max and says the target", async () => {
		const screen = render(Progress, { value: 31, max: 50, marker: 40, label: "Goal" });
		const tick = q<HTMLElement>(screen.container, ".ca-x-progress-marker");
		expect(tick.style.getPropertyValue("--ca-x-at")).toBe("0.8");
		const bar = screen.getByRole("progressbar", { name: "Goal" });
		expect(bar.getAttribute("aria-valuetext")).toBe("31 of 50, target 40");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("an app's own aria-valuetext wins", () => {
		const screen = render(Progress, { value: 1, marker: 2, label: "x", "aria-valuetext": "one" });
		expect(screen.getByRole("progressbar").getAttribute("aria-valuetext")).toBe("one");
	});

	it("meter is announced as a measurement", async () => {
		const screen = render(Progress, { value: 62, meter: true, label: "Monthly goal" });
		const meter = screen.getByRole("meter", { name: "Monthly goal" });
		expect(meter.getAttribute("aria-valuenow")).toBe("62");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});

// #2508: the bar colour says over budget, behind or done.
describe("Progress tone", () => {
	it("marks the bar with its tone; the default has none", async () => {
		const plain = render(Progress, { value: 1, label: "x" });
		expect(plain.getByRole("progressbar").hasAttribute("data-tone")).toBe(false);
		const over = render(Progress, {
			value: 112,
			max: 100,
			tone: "error",
			meter: true,
			label: "Budget",
		});
		const meter = over.getByRole("meter", { name: "Budget" });
		expect(meter.getAttribute("data-tone")).toBe("error");
		expect(await checkA11y(over.container)).toHaveNoViolations();
	});

	it("clamps the bar over max while the value text says the real number", () => {
		const screen = render(Progress, { value: 112, max: 100, label: "Budget" });
		expect(indicator(screen.container).style.getPropertyValue("--ca-x-progress")).toBe("100%");
		expect(screen.getByRole("progressbar").getAttribute("aria-valuetext")).toBe("112 of 100");
	});
});

// #2647: a goal ring inside a card, without a chart library.
describe("Progress shape=ring", () => {
	it("keeps the meter semantics and draws the arc and the marker", async () => {
		const screen = render(Progress, {
			shape: "ring",
			value: 25,
			marker: 75,
			meter: true,
			label: "Goal",
		});
		const meter = screen.getByRole("meter", { name: "Goal" });
		expect(meter.getAttribute("aria-valuetext")).toBe("25 of 100, target 75");
		expect(q(screen.container, ".ca-x-progress-arc").getAttribute("stroke-dashoffset")).toBe("75");
		expect(q(screen.container, ".ca-x-progress-tick").getAttribute("transform")).toBe(
			"rotate(270 32 32)"
		);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});
