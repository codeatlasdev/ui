import { describe, expect, it } from "bun:test";
import { checkA11y, click, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import DataTable from "./DataTable.svelte";
import TableState from "./TableState.test.svelte";

type Row = { id: string; name: string; risk: string };
const data: Row[] = [{ id: "a", name: "Ana", risk: "low" }];
const columns = [
	{ accessorKey: "name", header: "Name" },
	{
		accessorKey: "risk",
		header: "Risk",
		meta: { tip: "Chance of no next purchase", tipHref: "/help" },
	},
];

describe("column tip (#2527)", () => {
	it("is a button of its own that does not sort", async () => {
		const sorted: unknown[] = [];
		const { container } = render(DataTable, {
			columns,
			data,
			sortableHeaders: true,
			globalFilter: "",
			sorting: [],
			onSortingChange: (v: unknown) => sorted.push(v),
		});
		const th = container.querySelectorAll("thead th")[1]!;
		expect(th.getAttribute("aria-label")).toBe("Risk");
		const tip = th.querySelector<HTMLButtonElement>(".ca-info-tip")!;
		expect(tip.getAttribute("aria-label")).toBe("About Risk");
		await click(tip);
		expect(sorted).toHaveLength(0);
		await click(th.querySelector(".ca-col-header")!);
		expect(sorted).toHaveLength(1);
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});

describe("rowHref (#2488)", () => {
	it("makes the first cell a real link and follows it from the row", async () => {
		const followed: string[] = [];
		const { container } = render(DataTable, {
			columns,
			data,
			rowHref: (row: Row) => `/people/${row.id}`,
		});
		const link = container.querySelector<HTMLAnchorElement>("tbody a.ca-datatable__row-link")!;
		expect(link.getAttribute("href")).toBe("/people/a");
		expect(link.textContent).toBe("Ana");
		link.addEventListener("click", (e) => {
			e.preventDefault();
			followed.push("link");
		});
		const row = container.querySelector("tbody tr")!;
		expect(row.getAttribute("tabindex")).toBeNull();
		await click(row.querySelectorAll("td")[1]!);
		await click(link);
		expect(followed).toEqual(["link", "link"]);
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});

describe("useTableState param names (#2488)", () => {
	it("reads and writes the app's own names", () => {
		history.replaceState(null, "", "/orders?q=ana&p=2");
		let table!: any;
		render(TableState, {
			params: { search: "q", page: "p" },
			expose: (t: unknown) => (table = t),
		});
		expect(table.input).toMatchObject({ search: "ana", page: 2 });
	});
});
