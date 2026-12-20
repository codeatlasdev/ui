import { describe, expect, it } from "bun:test";
import { checkA11y, click, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import ToggleGroup from "./ToggleGroup.svelte";

const items = [
	{ value: "a", label: "Alpha" },
	{ value: "b", label: "Beta" },
	{ value: "c", label: "Gamma" },
];

describe("ToggleGroup", () => {
	it("single: a press selects, a second press clears", async () => {
		const seen: unknown[] = [];
		const screen = render(ToggleGroup, {
			type: "single",
			items,
			"aria-label": "Letters",
			onchange: (v: unknown) => seen.push(v),
		});
		await click(screen.getByRole("radio", { name: "Beta" }));
		expect(screen.getByRole("radio", { name: "Beta" }).getAttribute("aria-checked")).toBe("true");
		await click(screen.getByRole("radio", { name: "Beta" }));
		expect(seen).toEqual(["b", ""]);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("single + required: pressing the pressed item keeps it", async () => {
		const seen: unknown[] = [];
		const screen = render(ToggleGroup, {
			items,
			value: "a",
			required: true,
			"aria-label": "Letters",
			onchange: (v: unknown) => seen.push(v),
		});
		await click(screen.getByRole("radio", { name: "Alpha" }));
		expect(seen).toEqual([]);
		expect(screen.getByRole("radio", { name: "Alpha" }).getAttribute("aria-checked")).toBe("true");
	});

	it("multiple: presses add and remove, in the order of items", async () => {
		const seen: unknown[] = [];
		const screen = render(ToggleGroup, {
			type: "multiple",
			items,
			"aria-label": "Letters",
			onchange: (v: unknown) => seen.push(v),
		});
		await click(screen.getByRole("button", { name: "Gamma" }));
		await click(screen.getByRole("button", { name: "Alpha" }));
		await click(screen.getByRole("button", { name: "Gamma" }));
		expect(seen).toEqual([["c"], ["a", "c"], ["a"]]);
		expect(screen.getByRole("button", { name: "Alpha" }).getAttribute("aria-pressed")).toBe("true");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});
