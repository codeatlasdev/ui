import { describe, expect, it } from "bun:test";
import { fileSheet } from "../../../../tests/_helpers/css.ts";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import ActivityStrip from "./ActivityStrip.svelte";

const data = [
	{ label: "1h", a: 3, b: 1 },
	{ label: "2h", a: 4, b: 2 },
];

describe("ActivityStrip (#2517)", () => {
	it("shows the totals of both sides while no column is active", async () => {
		const { container } = render(ActivityStrip, { data, aLabel: "In", bLabel: "Out" });
		const caption = container.querySelector(".ca-activity-strip__caption")!;
		expect(caption.textContent?.replace(/\s+/g, " ").trim()).toBe("In 7 Out 3");
	});

	it("writes a mark's label above the plot, clear of the columns", () => {
		render(ActivityStrip, { data, marks: [{ at: 0, label: "dropped" }] });
		const style = fileSheet(new URL("./activity-strip.css", import.meta.url));
		const mark = document.querySelector(".ca-activity-strip__mark")!;
		expect(getComputedStyle(mark).top).toContain("-1");
		style.remove();
	});
});
