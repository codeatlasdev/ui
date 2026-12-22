import { describe, expect, it } from "bun:test";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import ActivityStrip from "./ActivityStrip.svelte";

const data = [
	{ label: "Mon", a: 8, target: 10 },
	{ label: "Tue", a: 0 },
	{ label: "Wed", a: 0, future: true },
];
const cols = (c: HTMLElement) => [...c.querySelectorAll(".ca-activity-strip__col")];
const heightOf = (el: Element) => (el as HTMLElement).style.getPropertyValue("--ca-strip-h");

// #2389: a goal per column, and columns that have not happened yet.
describe("ActivityStrip target and future", () => {
	it("draws the tick on the shared scale and says it", async () => {
		const screen = render(ActivityStrip, { data, aLabel: "Done" });
		const [mon] = cols(screen.container);
		// The target is the tallest value of the strip, so it sets the scale.
		expect(heightOf(mon.querySelector(".ca-x-strip-target")!)).toBe("100");
		expect(heightOf(mon.querySelector(".ca-activity-strip__bar--a")!)).toBe("80");
		expect(screen.getByRole("slider").getAttribute("aria-valuetext")).toBe(
			"Mon: Done 8, target 10"
		);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a future column is drawn and said apart from zero", () => {
		const screen = render(ActivityStrip, { data, aLabel: "Done" });
		const [, zero, future] = cols(screen.container);
		expect(zero.querySelector(".ca-x-strip-future")).toBeNull();
		expect(future.querySelector(".ca-x-strip-future")).not.toBeNull();
		const slider = screen.getByRole("slider");
		slider.dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true }));
		return Promise.resolve().then(() =>
			expect(slider.getAttribute("aria-valuetext")).toBe("Wed: not yet")
		);
	});
});
