import { describe, expect, it } from "bun:test";
import { checkA11y, render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import EmptyChart from "./EmptyChart.test.svelte";

const states = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>(".ca-chart-state")];

describe("a chart with nothing yet (#2235)", () => {
	it("holds what the app gives it, with its action in reach and no placeholder", async () => {
		const { container, getByRole } = render(EmptyChart, { own: true });
		const button = getByRole("button", { name: "Share the link" });
		// An image has no children for a screen reader: the action must not sit in one.
		expect(button.closest('[role="img"]')).toBeNull();
		expect(getByRole("link", { name: "Create a funnel" }).closest('[role="img"]')).toBeNull();
		expect(container.querySelector("[data-ca-ghost-mark]")).toBeNull();
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("says in words that there is nothing, without a label too", () => {
		const { container } = render(EmptyChart);
		expect(
			states(container).map((s) => [s.getAttribute("aria-label"), s.textContent?.trim()])
		).toEqual([
			["No data yet", "No data yet"],
			["Shows up after the first visit", "Shows up after the first visit"],
		]);
	});
});
