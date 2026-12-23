import { describe, expect, it, mock } from "bun:test";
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

// #2513: the bar is often the way into the detail.
describe("SegmentedBar onselect and showValue", () => {
	it("legend rows are the keyboard path; segments take the pointer only", async () => {
		const onselect = mock();
		const { container } = render(SegmentedBar, { items, onselect, label: "Costs" });
		const rows = [...container.querySelectorAll<HTMLButtonElement>("li button")];
		expect(rows).toHaveLength(2);
		rows[1].click();
		expect(onselect).toHaveBeenLastCalledWith(items[1]);
		container.querySelector<HTMLElement>(".ca-segmented-bar__seg")?.click();
		expect(onselect).toHaveBeenLastCalledWith(items[0]);
		expect(container.querySelector(".ca-segmented-bar__bar")?.getAttribute("aria-hidden")).toBe(
			"true"
		);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("without the list the segments are the buttons", async () => {
		const onselect = mock();
		const screen = render(SegmentedBar, { items, onselect, legend: false });
		screen.getByRole("button", { name: "Store 40 (40%)" }).click();
		expect(onselect).toHaveBeenCalledWith(items[1]);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("showValue writes the share inside each segment", () => {
		const { container } = render(SegmentedBar, { items, showValue: true });
		const inside = [...container.querySelectorAll(".ca-x-seg-value")].map((e) => e.textContent);
		expect(inside).toEqual(["60%", "40%"]);
	});
});
