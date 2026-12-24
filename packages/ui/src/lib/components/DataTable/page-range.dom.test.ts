import { beforeEach, describe, expect, it, mock } from "bun:test";
import { flushSync } from "svelte";
import { render, until } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import DataTable from "./DataTable.svelte";
import Server from "./PageRange.test.svelte";

const columns = [{ accessorKey: "name", header: "Name" }];
const rows = (n: number, from = 0) =>
	Array.from({ length: n }, (_, i) => ({ name: `R${from + i}` }));
const firstCell = (c: Element) => c.querySelector("tbody tr td")?.textContent?.trim();

beforeEach(() => history.replaceState(null, "", "/orders"));

describe("DataTable page past the end (#2846)", () => {
	it("moves to the last page when local rows go away", async () => {
		const view = render(DataTable, { columns, data: rows(45), pageSize: 10 });
		const next = view.container.querySelector<HTMLButtonElement>('[aria-label="Next page"]')!;
		for (let i = 0; i < 4; i++) {
			next.click();
			flushSync();
		}
		expect(firstCell(view.container)).toBe("R40");
		await view.rerender({ data: rows(40) });
		expect(firstCell(view.container)).toBe("R30");
	});

	it("moves a server table there, and waits while it loads", async () => {
		const onPaginationChange = mock();
		const view = render(DataTable, {
			columns,
			data: [],
			total: 41,
			loading: true,
			globalFilter: "",
			pagination: { pageIndex: 3, pageSize: 20 },
			onPaginationChange,
		} as never);
		expect(onPaginationChange).not.toHaveBeenCalled();
		await view.rerender({ loading: false });
		expect(onPaginationChange.mock.calls).toEqual([
			[{ pageIndex: 2, pageSize: 20 }, { replace: true }],
		]);
	});

	it("replaces the URL entry with useTableState", async () => {
		history.replaceState(null, "", "/orders?page=998");
		const entries = history.length;
		render(Server, { total: 1000 });
		await until(() => location.search === "?page=49" || null);
		expect(history.length).toBe(entries);
	});
});
