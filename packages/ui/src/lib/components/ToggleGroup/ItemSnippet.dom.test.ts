import { describe, expect, it, mock } from "bun:test";
import { createRawSnippet } from "svelte";
import {
	checkA11y,
	click,
	press,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import SegmentedControl from "./SegmentedControl.svelte";
import ToggleGroup from "./ToggleGroup.svelte";

const items = [
	{ value: "list", label: "List" },
	{ value: "grid", label: "Grid", "aria-label": "Grid view" },
];
const item = createRawSnippet<[{ item: { value: string }; selected: boolean }]>((args) => ({
	render: () => `<i aria-hidden="true">${args().item.value}:${args().selected}</i>`,
}));

// #2371: the app draws the inside of an item; the name stays `aria-label` or `label`.
for (const [name, Component] of [
	["ToggleGroup", ToggleGroup],
	["SegmentedControl", SegmentedControl],
] as const) {
	describe(`${name} item snippet`, () => {
		it("draws the snippet, keeps the name and the keyboard", async () => {
			const onchange = mock();
			const screen = render(Component as typeof SegmentedControl, {
				items,
				item,
				value: "list",
				"aria-label": "View",
				onchange,
			});
			const list = screen.getByRole("radio", { name: "List" });
			const grid = screen.getByRole("radio", { name: "Grid view" });
			expect(list.textContent?.trim()).toBe("list:true");
			expect(grid.textContent?.trim()).toBe("grid:false");
			expect(await checkA11y(screen.container)).toHaveNoViolations();
			list.focus();
			await press(list, "ArrowRight");
			expect(document.activeElement).toBe(grid);
			await click(grid);
			expect(onchange).toHaveBeenCalledWith("grid");
		});
	});
}
