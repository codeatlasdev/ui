import { describe, expect, it } from "bun:test";
import {
	checkA11y,
	click,
	render,
	until,
} from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import Select from "./Select/Select.svelte";
import ToggleGroup from "./ToggleGroup/ToggleGroup.svelte";

const options = [
	{ value: "r", label: "Red", color: "rgb(255, 0, 0)" },
	{ value: "g", label: "Green", color: "rgb(0, 128, 0)" },
];
const dots = (root: ParentNode) =>
	root.querySelectorAll('.ca-option-swatch[aria-hidden="true"]').length;

describe("option swatch (#2699)", () => {
	it("Select shows it in the trigger and in the list", async () => {
		const screen = render(Select, { label: "Colour", options, value: "r" } as never);
		const trigger = screen.container.querySelector<HTMLButtonElement>("button")!;
		expect(dots(trigger)).toBe(1);
		await click(trigger);
		const list = await until(() => document.querySelector('[role="listbox"]'));
		expect(dots(list)).toBe(2);
		expect([...list.querySelectorAll('[role="option"]')].map((o) => o.textContent?.trim())).toEqual(
			["Red", "Green"]
		);
	});

	it("ToggleGroup items take one", async () => {
		const { container } = render(ToggleGroup, { items: options, "aria-label": "Colour" } as never);
		expect(dots(container)).toBe(2);
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});
