import { describe, expect, it } from "bun:test";
import { checkA11y, press, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Slider from "./Slider.svelte";

describe("Slider label and value (#2542)", () => {
	it("draws the label and the value, and speaks the formatted value", async () => {
		const { container, getByRole } = render(Slider, {
			label: "Sleep",
			showValue: true,
			value: 6,
			max: 10,
			format: (v: number) => `${v} of 10`,
		});
		const thumb = getByRole("slider", { name: "Sleep" });
		expect(container.querySelector("output")!.textContent).toBe("6 of 10");
		expect(thumb.getAttribute("aria-valuetext")).toBe("6 of 10");
		await press(thumb, "ArrowRight");
		expect(container.querySelector("output")!.textContent).toBe("7 of 10");
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("a range shows both ends; hideLabel draws no label", () => {
		const range = render(Slider, { label: "Price", showValue: true, values: [10, 40] });
		expect(range.container.querySelector("output")!.textContent).toBe("10 – 40");
		const bare = render(Slider, { label: "Volume", hideLabel: true });
		expect(bare.container.textContent?.trim()).toBe("");
		expect(bare.getByRole("slider", { name: "Volume" })).not.toBeNull();
	});
});
