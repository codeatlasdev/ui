import { beforeEach, describe, expect, it } from "bun:test";
import { render, until } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import TableState from "./TableState.test.svelte";

beforeEach(() => history.replaceState(null, "", "/orders"));

describe("useTableState (#2706)", () => {
	it("keeps page, sort, search and filters in the URL and goes back to page one", async () => {
		let table!: any;
		render(TableState, { expose: (t: typeof table) => (table = t) });
		const query = () => decodeURIComponent(location.search);
		expect(table.input).toMatchObject({ page: 0, sortBy: "createdAt", sortOrder: "desc" });
		table.props.onPaginationChange({ pageIndex: 2, pageSize: 20 });
		await until(() => query() === "?page=2" || null);
		table.setFilter("status", ["paid", "late"]);
		await until(() => query() === "?status=paid,late" || null);
		expect(table.input.filters).toEqual({ status: ["paid", "late"] });
		table.props.onSortingChange([{ id: "total", desc: false }]);
		await until(() => query().includes("sortBy=total&sortDesc=false") || null);
		table.props.onGlobalFilterChange("ana");
		expect(table.props.globalFilter).toBe("ana");
		expect(table.input.search).toBeUndefined();
		await until(() => table.input.search === "ana" || null);
		table.props.onClearFilters!();
		await until(() => !query().includes("status") || null);
	});
});

describe("useTableState default sort (#2707)", () => {
	it("goes back to the default direction when the user picks no sort", async () => {
		let table!: any;
		render(TableState, { expose: (t: typeof table) => (table = t) });
		table.props.onSortingChange([{ id: "total", desc: false }]);
		await until(() => location.search.includes("sortBy=total") || null);
		table.props.onSortingChange([]);
		await until(() => !location.search.includes("sortBy") || null);
		expect(table.input).toMatchObject({ sortBy: "createdAt", sortOrder: "desc" });
	});
});
