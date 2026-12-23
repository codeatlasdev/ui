import { describe, expect, it } from "bun:test";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import ActivityStrip from "./ActivityStrip.svelte";

const data = Array.from({ length: 24 }, (_, i) => ({ label: `${i}h`, a: i }));

// #2517: a recent mark wrote its label past the end of the plot and the page scrolled sideways.
describe("ActivityStrip near its edges (#2517)", () => {
	it("writes a mark's label on the side that has more room", () => {
		const before = (at: number) => {
			const { container } = render(ActivityStrip, { data, marks: [{ at, label: "dropped here" }] });
			return container.querySelector(".ca-activity-strip__mark")?.hasAttribute("data-before");
		};
		expect([0, 11, 12, 23].map(before)).toEqual([false, false, true, true]);
	});
});
