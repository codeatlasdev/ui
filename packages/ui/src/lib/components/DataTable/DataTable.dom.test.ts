import { afterEach, describe, expect, it } from "bun:test";
import { checkA11y, click, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { setLocale } from "../../i18n/state.svelte.ts";
import DataTable from "./DataTable.svelte";
import DataTableFacetedFilter from "./DataTableFacetedFilter.svelte";

type Row = { id: string; name: string };
const rows = (n: number): Row[] =>
	Array.from({ length: n }, (_, i) => ({ id: `r${i}`, name: `Row ${i}` }));
const columns = [{ accessorKey: "name", header: "Nome" }];

afterEach(() => setLocale("en"));

describe("DataTable in the app's language (#2330)", () => {
	it("writes the count and pager in pt-BR, grouped", async () => {
		setLocale("pt-BR");
		const { container } = render(DataTable, { columns, data: rows(1234) });
		expect(container.querySelector(".ca-dt-toolbar__count")?.textContent?.trim()).toBe(
			"1.234 resultados"
		);
		expect(container.querySelector(".ca-dt-pagination__count")?.textContent).toContain("1.234");
		expect(container.textContent).not.toMatch(/result(s)?\b|selected/);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("offers `pageSizes`, with the current size among them and selected", () => {
		const { container } = render(DataTable, {
			columns,
			data: rows(80),
			pageSize: 25,
			pageSizes: [10, 50],
		});
		const select = container.querySelector<HTMLSelectElement>(".ca-dt-pagination__select")!;
		expect([...select.options].map((o) => o.value)).toEqual(["10", "25", "50"]);
		expect(select.value).toBe("25");
	});

	it("counts a facet's selection in pt-BR", () => {
		setLocale("pt-BR");
		const { container } = render(DataTableFacetedFilter, {
			title: "Status",
			selected: ["a", "b", "c"],
			onSelectionChange: () => {},
		});
		expect(container.querySelector(".ca-facet__badge")?.textContent).toBe("3 selecionados");
	});
});

describe("DataTable count while a server table loads (#2736)", () => {
	const count = (c: Element) => c.querySelector(".ca-dt-toolbar__count")?.textContent?.trim();
	const pager = (c: Element) => c.querySelector(".ca-dt-pagination__count")?.textContent ?? "";

	it("says nothing before the first page, then the count, and keeps it on a refresh", async () => {
		const { container, rerender } = render(DataTable, {
			columns,
			data: [],
			total: 0,
			isLoading: true,
			globalFilter: "",
			pagination: { pageIndex: 0, pageSize: 10 },
		});
		expect(count(container)).toBe("");
		expect(pager(container)).not.toContain("0");
		await rerender({ data: rows(2), total: 40, isLoading: false });
		expect(count(container)).toBe("40 results");
		expect(pager(container)).toContain("40");
		await rerender({ isLoading: true });
		expect(count(container)).toBe("40 results");
	});

	it("says 0 results once an empty answer arrived, and through its refresh", async () => {
		const { container, rerender } = render(DataTable, {
			columns,
			data: [],
			total: 0,
			isLoading: true,
			globalFilter: "",
			pagination: { pageIndex: 0, pageSize: 10 },
		});
		await rerender({ isLoading: false });
		expect(count(container)).toBe("0 results");
		await rerender({ isLoading: true });
		expect(count(container)).toBe("0 results");
	});
});
