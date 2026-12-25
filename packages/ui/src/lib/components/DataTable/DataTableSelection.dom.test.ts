import { afterEach, describe, expect, it, spyOn } from "bun:test";
import { renderComponent } from "@tanstack/svelte-table";
import {
	byRole,
	checkA11y,
	click,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { setLocale } from "../../i18n/state.svelte.ts";
import DataTable from "./DataTable.svelte";
import DataTableColumnHeader from "./DataTableColumnHeader.svelte";

type Row = { id: string; name: string };
const rows = (n: number): Row[] =>
	Array.from({ length: n }, (_, i) => ({ id: `r${i}`, name: `Row ${i}` }));
const columns = [{ accessorKey: "name", header: "Name" }];
const rowId = (r: Row) => r.id;
const sortHeader = ({ column }: { column: unknown }) =>
	renderComponent(DataTableColumnHeader, { column: column as never, title: "Name" });
const bulkActions = () => [{ label: "Archive", onSelect: () => {} }];

const box = (root: HTMLElement, name: string) => byRole(root, "checkbox", { name, exact: true });
const bar = (root: HTMLElement) => root.querySelector(".ca-datatable__bulk");
const count = (root: HTMLElement) => bar(root)?.querySelector("span")?.textContent;
const all = "Select all rows on this page";

afterEach(() => setLocale("en"));

describe("DataTable row selection (#2329)", () => {
	it("keeps the selection by rowId across paging and sorting", async () => {
		const seen: string[][] = [];
		const { container, getByRole } = render(DataTable, {
			columns,
			data: rows(12),
			rowId,
			bulkActions: (ids: string[]) => [{ label: "Archive", onSelect: () => seen.push(ids) }],
		});
		await click(box(container, "Select Row 1"));
		await click(getByRole("button", { name: "Next page" }));
		await click(box(container, "Select Row 10"));
		expect(count(container)).toBe("2 selected");
		await click(getByRole("button", { name: "Previous page" }));
		expect((box(container, "Select Row 1") as HTMLInputElement).checked).toBe(true);
		await click(getByRole("button", { name: "Archive" }));
		expect(seen).toEqual([["r1", "r10"]]);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("keeps the selection on the same rows after sorting", async () => {
		const { container } = render(DataTable, {
			columns: [{ accessorKey: "name", header: sortHeader }],
			data: rows(12),
			rowId,
			bulkActions,
		});
		await click(box(container, "Select Row 2"));
		const order = () =>
			[...container.querySelectorAll("tbody tr[data-row]")].map((tr) => tr.textContent?.trim());
		await click(byRole(container, "button", { name: "Name" }));
		await click(byRole(container, "button", { name: "Name" }));
		expect(order()[0]).toBe("Row 11");
		expect(count(container)).toBe("1 selected");
		await click(byRole(container, "button", { name: "Name" }));
		expect((box(container, "Select Row 2") as HTMLInputElement).checked).toBe(true);
		expect(box(container, "Select Row 1") as HTMLInputElement).toHaveProperty("checked", false);
	});

	it("selects the page from the header, mixed when partial, and clears", async () => {
		const { container, getByRole } = render(DataTable, {
			columns,
			data: rows(12),
			rowId,
			bulkActions,
		});
		const head = () => box(container, all) as HTMLInputElement;
		await click(box(container, "Select Row 0"));
		expect(head().getAttribute("aria-checked")).toBe("mixed");
		await click(head());
		expect(head().checked).toBe(true);
		expect(count(container)).toBe("10 selected");
		await click(getByRole("button", { name: "Clear selection" }));
		expect(bar(container)).toBeNull();
		expect(head().checked).toBe(false);
		expect(document.activeElement).toBe(head());
	});

	it("announces the count in the app's language", async () => {
		setLocale("pt-BR");
		const { container } = render(DataTable, { columns, data: rows(2), rowId, selected: [] });
		await click(box(container, "Selecionar Row 0"));
		const said = () =>
			[...document.querySelectorAll("[aria-live]")].some((e) => e.textContent === "1 selecionado");
		expect(await until(said)).toBe(true);
	});

	it("drops a row that leaves the data in simple mode, keeps it in controlled", async () => {
		for (const [extra, left] of [
			[{}, "1 selected"],
			[{ globalFilter: "" }, "2 selected"],
		] as const) {
			const data = rows(3);
			const view = render(DataTable, { columns, data, rowId, bulkActions, ...extra });
			await click(box(view.container, "Select Row 0"));
			await click(box(view.container, "Select Row 1"));
			await view.rerender({ data: data.slice(1) });
			expect(await until(() => count(view.container) === left)).toBe(true);
			view.unmount();
		}
	});

	it("puts a checkbox on phone cards, and one for the page", async () => {
		const mq = spyOn(window, "matchMedia").mockReturnValue({
			matches: true,
			addEventListener: () => {},
			removeEventListener: () => {},
		} as unknown as MediaQueryList);
		const opened: string[] = [];
		const { container } = render(DataTable, {
			columns,
			data: rows(2),
			rowId,
			bulkActions,
			onRowClick: (r: Row) => opened.push(r.id),
		});
		await click(box(container, "Select Row 1"));
		expect(count(container)).toBe("1 selected");
		expect(opened).toEqual([]);
		await click(box(container, all));
		expect(count(container)).toBe("2 selected");
		expect(await checkA11y(container)).toHaveNoViolations();
		mq.mockRestore();
	});

	it("adds no checkbox to a table that does not ask for selection", () => {
		const { container } = render(DataTable, { columns, data: rows(2), rowId });
		expect(container.querySelector("input[type=checkbox]")).toBeNull();
	});
});
