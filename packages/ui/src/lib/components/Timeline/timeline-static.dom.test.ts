import { describe, expect, it } from "bun:test";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import TimelineStatic from "./TimelineStatic.test.svelte";

// #2390: a body that is always shown, and elements in the header line.
describe("Timeline collapsible={false}", () => {
	it("shows the detail with no toggle, unless an item asks for one", async () => {
		const screen = render(TimelineStatic, {});
		const [fixed, own] = screen.container.querySelectorAll("li");
		expect(fixed.querySelector("button")).toBeNull();
		expect(fixed.querySelector<HTMLElement>(".ca-timeline__detail")?.hidden).toBe(false);
		expect(own.querySelector("button")?.getAttribute("aria-expanded")).toBe("false");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("label and meta snippets render in the header line", () => {
		const { container } = render(TimelineStatic, {});
		const [fixed, own] = container.querySelectorAll(".ca-timeline__header");
		expect(fixed.querySelector(".ca-timeline__label [data-testid=badge]")).not.toBeNull();
		expect(fixed.querySelector(".ca-timeline__meta [data-testid=meta-ok]")).not.toBeNull();
		expect(own.querySelector("button [data-testid=badge]")).not.toBeNull();
	});
});
