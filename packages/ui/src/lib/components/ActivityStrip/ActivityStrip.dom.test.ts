import { describe, expect, it } from "bun:test";
import {
	byRole,
	checkA11y,
	press,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import ActivityStrip from "./ActivityStrip.svelte";

const data = [
	{ label: "1h", a: 100, b: 5 },
	{ label: "2h", a: 40, b: 10 },
	{ label: "3h", a: 60, b: 0 },
];

describe("ActivityStrip scale, axis and marks (#1787)", () => {
	it("scales each side to its peak and moves the axis by the peaks", async () => {
		const { container } = render(ActivityStrip, {
			data,
			aLabel: "Received",
			bLabel: "Sent",
			scale: "side",
			axis: "proportional",
		});
		const plot = byRole(container, "slider");
		expect(plot.style.getPropertyValue("--ca-strip-axis")).toBe("80");
		const sent = [...container.querySelectorAll<HTMLElement>(".ca-activity-strip__bar--b")];
		expect(sent.map((b) => b.style.getPropertyValue("--ca-strip-h"))).toEqual(["50", "100"]);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("draws a mark at its column and speaks it with that column", async () => {
		const { container } = render(ActivityStrip, {
			data,
			aLabel: "Received",
			marks: [{ at: 1, label: "Session dropped" }],
		});
		const mark = container.querySelector<HTMLElement>(".ca-activity-strip__mark");
		expect(mark?.style.getPropertyValue("--ca-strip-at")).toBe("1");
		expect(mark?.textContent).toBe("Session dropped");
		const plot = byRole(container, "slider");
		plot.focus();
		await press(plot, "ArrowRight");
		expect(plot.getAttribute("aria-valuetext")).toBe(
			"2h: Received 40, Below the axis 10 (Session dropped)"
		);
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});
