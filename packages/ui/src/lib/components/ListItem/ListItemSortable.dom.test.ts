import { describe, expect, it } from "bun:test";
import { checkA11y, click, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Sortable from "./ListItemSortable.test.svelte";

describe("ListItem in a SortableList (#2485)", () => {
	it("marks the selected row, beside the list's own grip and menu", async () => {
		const view = render(Sortable);
		const current = () =>
			[...view.container.querySelectorAll("[aria-current='true']")].map((e) =>
				e.textContent?.trim()
			);
		expect(current()).toEqual(["Cover"]);
		await click(view.getByRole("button", { name: "Prices", exact: true }));
		expect(current()).toEqual(["Prices"]);
		expect(view.container.querySelector("li li")).toBeNull();
		expect(view.getByRole("button", { name: "Move Prices" })).toBeDefined();
		expect(await checkA11y(view.container)).toHaveNoViolations();
	});
});
