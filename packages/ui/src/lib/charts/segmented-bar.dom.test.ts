import { describe, expect, it } from "bun:test";
import { checkA11y, render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import SegmentedBar from "./SegmentedBar.svelte";

const items = [
	{ label: "Web", value: 60 },
	{ label: "Store", value: 40 },
];

describe("SegmentedBar legend={false} (#2388)", () => {
	it("drops the list and names the bar with every part and share", async () => {
		const screen = render(SegmentedBar, { items, legend: false, label: "Channels" });
		expect(screen.container.querySelector("ul")).toBeNull();
		screen.getByRole("img", { name: "Channels: Web 60 (60%), Store 40 (40%)" });
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("needs no label, and percent={false} leaves the shares out of the list only", () => {
		const screen = render(SegmentedBar, { items, legend: false, percent: false });
		expect(screen.getByRole("img", { name: "Web 60 (60%), Store 40 (40%)" })).not.toBeNull();
		expect(screen.container.querySelector("ul")).toBeNull();
	});

	it("keeps the list, with the bar silent, by default", () => {
		const { container } = render(SegmentedBar, { items });
		expect(container.querySelectorAll("li").length).toBe(2);
		expect(container.querySelector("[role=img]")).toBeNull();
	});
});
