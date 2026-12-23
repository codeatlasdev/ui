import { describe, expect, it, spyOn } from "bun:test";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import DataTable from "./DataTable.svelte";

const columns = [
	{ accessorKey: "name", header: "Name", enableSorting: true },
	{ accessorKey: "note", header: "Note" },
];
const data = [{ name: "Ana", note: null }];
const second = (c: Element) => c.querySelector("tbody td:nth-child(2)")!;

describe("DataTable list details (#2726)", () => {
	it("shows a dash for an empty value, said as no value, unless told not to", async () => {
		const view = render(DataTable, { columns, data });
		expect(second(view.container).querySelector("[aria-hidden]")?.textContent).toBe("—");
		expect(second(view.container).querySelector(".ca-sr-only")?.textContent).toBe("No value");
		expect(await checkA11y(view.container)).toHaveNoViolations();
		const blank = render(DataTable, { columns, data, emptyCell: "" });
		expect(second(blank.container).textContent?.trim()).toBe("");
	});

	it("writes the total and the failed load in the app's words", () => {
		const view = render(DataTable, {
			columns,
			data,
			labels: { total: (n: string) => `${n} records` },
		});
		expect(view.container.querySelector(".ca-dt-pagination__count")?.textContent).toContain(
			"1 records"
		);
		const failed = render(DataTable, {
			columns,
			data: [],
			query: { isPending: false, isFetching: false, isError: true },
			labels: { error: "Orders did not load" },
		});
		expect(failed.container.textContent).toContain("Orders did not load");
	});

	it("leaves the sort select off phone cards with `mobileSort={false}`", () => {
		const mq = spyOn(window, "matchMedia").mockReturnValue({
			matches: true,
			addEventListener: () => {},
			removeEventListener: () => {},
		} as unknown as MediaQueryList);
		expect(
			render(DataTable, { columns, data }).container.querySelector(".ca-datatable__sort")
		).not.toBeNull();
		const without = render(DataTable, { columns, data, mobileSort: false });
		expect(without.container.querySelector(".ca-datatable__sort")).toBeNull();
		mq.mockRestore();
	});
});
