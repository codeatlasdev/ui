import { expect, it } from "bun:test";
import {
	checkA11y,
	click,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import FilterBar from "./FilterBar.svelte";

const filters = [{ id: "status", label: "Status", options: [{ value: "open", label: "Open" }] }];
const closed = (root: ParentNode) =>
	[...root.querySelectorAll(".ca-sel__value")].map((v) => v.textContent?.trim());

// In the row the closed trigger is all there is to name the filter; in the sheet its label stands above it.
it("names a filter once in the sheet and in the trigger of the row", async () => {
	const row = render(FilterBar, { filters, mode: "instant" });
	expect(closed(row.container)).toEqual(["Status"]);

	const phone = render(FilterBar, { filters, mode: "apply" });
	await click(phone.getByRole("button", { name: "Filters" }));
	const sheet = await until(() => document.querySelector<HTMLElement>("dialog[open]"));
	expect(closed(sheet)).toEqual(["All"]);
	expect(await checkA11y(sheet)).toHaveNoViolations();
});
