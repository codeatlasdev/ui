import { describe, expect, it, mock, spyOn } from "bun:test";
import { flushSync } from "svelte";
import { checkA11y, click, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import DataTable from "./DataTable.svelte";
import { searchAndSort } from "./table-simple.ts";

type Row = { id: string; name: string; group: string };
const rows: Row[] = [
	{ id: "b", name: "Bia", group: "x" },
	{ id: "a", name: "Ana", group: "x" },
];
const columns = [
	{ accessorKey: "name", header: "Name" },
	{ accessorKey: "group", header: "Group" },
];
const base = { columns, data: rows, rowId: (r: Row) => r.id };

/** Server mode: every controlled prop. */
const server = {
	...base,
	total: 2,
	globalFilter: "",
	onGlobalFilterChange: () => {},
	pagination: { pageIndex: 0, pageSize: 10 },
	onPaginationChange: () => {},
	sorting: [{ id: "group", desc: false }],
	onSortingChange: () => {},
};

const busy = (c: Element) => c.querySelector("[aria-busy='true']");

describe("DataTable loading and refreshing (#2620)", () => {
	it.each([
		["refreshing", { refreshing: true }],
		["isLoading with rows on screen", { isLoading: true }],
		["a refetching query", { query: { isPending: false, isFetching: true } }],
	])("%s keeps the rows as they are and shows the line", async (_, props) => {
		const { container } = render(DataTable, { ...base, ...props });
		expect(busy(container)).toBeNull();
		expect(container.querySelector(".ca-datatable__busy")).not.toBeNull();
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("shows the skeleton and aria-busy on the first load of a query", () => {
		const { container } = render(DataTable, {
			...base,
			data: [],
			query: { isPending: true, isFetching: true },
		});
		expect(busy(container)).not.toBeNull();
		expect(container.querySelector(".ca-datatable__skeleton")).not.toBeNull();
	});

	it("is busy while the old page stands in for the new one", () => {
		const { container } = render(DataTable, {
			...base,
			query: { isPending: false, isFetching: true, isPlaceholderData: true },
		});
		expect(busy(container)).not.toBeNull();
	});

	it("does not warn about ORDER BY for a row the user dragged", async () => {
		const warn = spyOn(console, "warn").mockImplementation(() => {});
		const props = { ...server, onReorder: () => {} };
		const view = render(DataTable, props);
		await view.rerender({ ...props, data: [...rows] });
		await view.rerender({ ...props, data: [...rows].reverse() });
		expect(warn.mock.calls.join()).not.toContain("came back in a new order");
		warn.mockRestore();
	});

	it("warns when the same rows come back in another order, not after a sort", async () => {
		const warn = spyOn(console, "warn").mockImplementation(() => {});
		const view = render(DataTable, server);
		const reversed = [...rows].reverse();
		// The sort changes, then its rows arrive: expected.
		await view.rerender({ ...server, sorting: [{ id: "group", desc: true }] });
		await view.rerender({ ...server, sorting: [{ id: "group", desc: true }], data: reversed });
		expect(warn).not.toHaveBeenCalled();
		// A refetch of the same query shuffles them.
		await view.rerender({ ...server, sorting: [{ id: "group", desc: true }], data: [...rows] });
		expect(warn.mock.calls.join()).toContain("came back in a new order");
		expect(warn.mock.calls.join()).toContain("ORDER BY");
		warn.mockRestore();
	});

	it("breaks ties by rowId when it sorts itself", () => {
		const sorted = searchAndSort(rows, "", [{ id: "group", desc: false }], columns, (r) => r.id);
		expect(sorted.map((r) => r.id)).toEqual(["a", "b"]);
	});
});

describe("DataTable with a failed query (#2620)", () => {
	const failed = { isPending: false, isFetching: false, isError: true };

	it("says so with a retry instead of `no results`", async () => {
		const refetch = mock(() => {});
		const view = render(DataTable, {
			...server,
			data: [],
			total: 0,
			globalFilter: "x",
			query: { ...failed, refetch },
		});
		await click(view.getByRole("button", { name: "Try again" }));
		expect(refetch).toHaveBeenCalled();
		expect(view.container.querySelector("table")).toBeNull();
		expect(await checkA11y(view.container)).toHaveNoViolations();
	});

	it("keeps old rows on screen when a refetch fails", () => {
		const { container } = render(DataTable, { ...base, query: failed });
		expect(container.querySelectorAll("tbody tr[data-row]")).toHaveLength(2);
	});
});

describe("DataTable count on a first load through `query` or `loading` (#2622)", () => {
	const count = (c: Element) => c.querySelector(".ca-dt-pagination__count")!.textContent?.trim();
	const none = { ...server, data: [], total: 0 };

	it.each([
		["a pending query", { query: { isPending: true, isFetching: true } }],
		["`loading`", { loading: true }],
		["a failed first load", { query: { isPending: false, isFetching: false, isError: true } }],
	])("%s says none", (_, props) => {
		const { container } = render(DataTable, { ...none, ...props });
		expect(count(container)).toBe("");
		expect(container.textContent).not.toContain("0 results");
	});

	it("says zero once the query answered zero", async () => {
		const view = render(DataTable, { ...none, query: { isPending: true, isFetching: true } });
		await view.rerender({ ...none, query: { isPending: false, isFetching: false } });
		expect(count(view.container)).toContain("0");
	});

	it("keeps `no results` for a search when the rows are here and a refetch failed", () => {
		const view = render(DataTable, {
			...server,
			data: [],
			total: 0,
			globalFilter: "zz",
		});
		expect(view.container.querySelector("table")).not.toBeNull();
		const simple = render(DataTable, {
			...base,
			query: { isPending: false, isFetching: false, isError: true },
		});
		const input = simple.container.querySelector<HTMLInputElement>("input")!;
		input.value = "zz";
		input.dispatchEvent(new Event("input", { bubbles: true }));
		flushSync();
		expect(simple.container.querySelector(".ca-datatable__no-results")).not.toBeNull();
	});

	it("keeps the public `--busy` classes while rows are refetched", () => {
		const { container } = render(DataTable, { ...base, refreshing: true });
		expect(container.querySelector(".ca-datatable__scroll--busy")).not.toBeNull();
	});
});
