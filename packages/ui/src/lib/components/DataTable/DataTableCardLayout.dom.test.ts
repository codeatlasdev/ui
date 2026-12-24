import { afterAll, beforeAll, describe, expect, it, spyOn } from "bun:test";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import DataTable from "./DataTable.svelte";

const columns = [
	{ accessorKey: "name", header: "Name", enableSorting: true },
	{ accessorKey: "stage", header: "Stage", meta: { mobile: "subtitle" as const } },
];
const data = [{ id: "a", name: "Ana", stage: "New" }];
let mq: { mockRestore(): void };
beforeAll(() => {
	mq = spyOn(window, "matchMedia").mockReturnValue({
		matches: true,
		addEventListener: () => {},
		removeEventListener: () => {},
	} as unknown as MediaQueryList);
});
afterAll(() => mq.mockRestore());

describe("DataTable phone cards", () => {
	// Focus and reading order follow what is drawn: checkbox, title, actions on one line, then the rest.
	it("keeps the checkbox and the actions on the title's line", async () => {
		const view = render(DataTable, {
			columns,
			data,
			rowId: (r: { id: string }) => r.id,
			bulkActions: () => [],
			rowActions: () => [{ label: "Open", onSelect: () => {} }],
		});
		const card = view.container.querySelector(".ca-datatable__card")!;
		expect([...card.children].map((c) => c.classList[0])).toEqual([
			"ca-datatable__card-select",
			"ca-datatable__card-title",
			"ca-datatable__card-actions",
			"ca-datatable__card-subtitle",
		]);
		expect(await checkA11y(view.container)).toHaveNoViolations();
	});

	it("puts two shortcuts or more last, in the markup too", () => {
		const view = render(DataTable, {
			columns,
			data,
			rowActions: () =>
				["Call", "Mail"].map((label) => ({ label, primary: true, onSelect: () => {} })),
		});
		const card = view.container.querySelector(".ca-datatable__card")!;
		expect(card.lastElementChild?.classList.contains("ca-datatable__card-actions")).toBe(true);
	});

	it("draws its own chevron on the sort select, as the page size does", () => {
		const view = render(DataTable, { columns, data });
		expect(view.container.querySelector(".ca-datatable__sort select + svg")).not.toBeNull();
	});
});
